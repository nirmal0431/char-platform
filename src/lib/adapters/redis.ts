import Redis from "ioredis";

export interface BufferedAnalyticsEvent {
  event_type: string;
  qr_code?: string | null;
  qr_code_id?: string | null;
  session_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface RedisAdapter {
  mode: "redis" | "memory";
  pushAnalyticsEvent(event: BufferedAnalyticsEvent): Promise<number>;
  drainAnalyticsEvents(maxBatch?: number): Promise<BufferedAnalyticsEvent[]>;
  getBufferSize(): Promise<number>;
  incrementRateLimit(key: string, windowSeconds: number): Promise<number>;
}

const ANALYTICS_QUEUE_KEY = "char:analytics:buffer";

declare global {
  var __charRedisClient: Redis | undefined;
  var __charMemoryQueue: BufferedAnalyticsEvent[] | undefined;
  var __charMemoryRates: Map<string, { count: number; expiresAt: number }> | undefined;
}

function getMemoryQueue(): BufferedAnalyticsEvent[] {
  if (!globalThis.__charMemoryQueue) {
    globalThis.__charMemoryQueue = [];
  }
  return globalThis.__charMemoryQueue;
}

function getMemoryRates(): Map<string, { count: number; expiresAt: number }> {
  if (!globalThis.__charMemoryRates) {
    globalThis.__charMemoryRates = new Map();
  }
  return globalThis.__charMemoryRates;
}

function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (!globalThis.__charRedisClient) {
    globalThis.__charRedisClient = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: false,
      lazyConnect: true,
    });
  }
  return globalThis.__charRedisClient;
}

export function getRedisAdapter(): RedisAdapter {
  const client = getRedisClient();

  if (!client) {
    return {
      mode: "memory",
      async pushAnalyticsEvent(event) {
        const q = getMemoryQueue();
        q.push(event);
        return q.length;
      },
      async drainAnalyticsEvents(maxBatch = 200) {
        const q = getMemoryQueue();
        return q.splice(0, maxBatch);
      },
      async getBufferSize() {
        return getMemoryQueue().length;
      },
      async incrementRateLimit(key, windowSeconds) {
        const map = getMemoryRates();
        const now = Date.now();
        const existing = map.get(key);
        if (!existing || existing.expiresAt <= now) {
          map.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
          return 1;
        }
        existing.count += 1;
        return existing.count;
      },
    };
  }

  return {
    mode: "redis",
    async pushAnalyticsEvent(event) {
      try {
        return await client.rpush(ANALYTICS_QUEUE_KEY, JSON.stringify(event));
      } catch {
        const q = getMemoryQueue();
        q.push(event);
        return q.length;
      }
    },
    async drainAnalyticsEvents(maxBatch = 200) {
      try {
        const raw = await client.lrange(ANALYTICS_QUEUE_KEY, 0, maxBatch - 1);
        if (raw.length === 0) return [];
        await client.ltrim(ANALYTICS_QUEUE_KEY, raw.length, -1);
        return raw
          .map((item) => {
            try {
              return JSON.parse(item) as BufferedAnalyticsEvent;
            } catch {
              return null;
            }
          })
          .filter((e): e is BufferedAnalyticsEvent => e !== null);
      } catch {
        return getMemoryQueue().splice(0, maxBatch);
      }
    },
    async getBufferSize() {
      try {
        return await client.llen(ANALYTICS_QUEUE_KEY);
      } catch {
        return getMemoryQueue().length;
      }
    },
    async incrementRateLimit(key, windowSeconds) {
      try {
        const fullKey = `char:rl:${key}`;
        const count = await client.incr(fullKey);
        if (count === 1) {
          await client.expire(fullKey, windowSeconds);
        }
        return count;
      } catch {
        const map = getMemoryRates();
        const now = Date.now();
        const existing = map.get(key);
        if (!existing || existing.expiresAt <= now) {
          map.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
          return 1;
        }
        existing.count += 1;
        return existing.count;
      }
    },
  };
}
