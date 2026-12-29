import crypto from "node:crypto";

export interface ReviewDraftResult {
  draft: string;
  mode: "gemini" | "openai" | "mock";
}

export interface ReviewAnalysisResult {
  sentiment: "positive" | "neutral" | "negative";
  topics: string[];
  aiReplyDraft: string;
  mode: "gemini" | "openai" | "mock";
}

const KNOWN_TOPICS = [
  "Food",
  "Sea View",
  "Service",
  "Ambience",
  "Drinks",
  "Wait Time",
  "Cleanliness",
];

function pick<T>(arr: T[]): T {
  const idx = crypto.randomInt(0, arr.length);
  return arr[idx];
}

/**
 * Strips any accidental promotional / discount language from owner replies
 * to comply with Google Maps UGC & reputation quality guidelines.
 */
export function sanitizeOwnerReply(reply: string): string {
  return reply
    .replace(/\b(\d+%\s*off|discount|voucher|coupon|promo\s*code|free\s+drink)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function callLiveLlm(prompt: string): Promise<{ text: string; provider: "gemini" | "openai" } | null> {
  const apiKey = process.env.LLM_API_KEY?.trim();
  const provider = (process.env.LLM_PROVIDER || "gemini").toLowerCase();
  if (!apiKey) return null;

  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.9,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      return text ? { text, provider: "openai" } : null;
    }

    // Default: Gemini Flash
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.95, maxOutputTokens: 240 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text ? { text, provider: "gemini" } : null;
  } catch {
    return null;
  }
}

/**
 * Generates a natural, varied, coastal-tone guest review suggestion.
 * Never produces identical static templates across requests.
 */
export async function generateGuestReviewSuggestion(params: {
  highlights: string[];
  ratingLabel?: string;
  zone?: string;
}): Promise<ReviewDraftResult> {
  const highlights =
    params.highlights.length > 0 ? params.highlights : ["Food", "Sea View"];
  const nonce = crypto.randomBytes(3).toString("hex");

  const prompt = [
    `Write ONE short, genuine, casual 2-sentence Google review from a guest who just visited CHAR, a beachfront grill restaurant and food truck in Chennai.`,
    `Highlights to mention naturally: ${highlights.join(", ")}.`,
    params.zone ? `Seating area: ${params.zone}.` : "",
    `Tone: warm, authentic, coastal, varied phrasing (variation seed ${nonce}).`,
    `Do NOT use clichés, hashtags, emojis, or mention any offers, coupons, or discounts. Return only the review text.`,
  ]
    .filter(Boolean)
    .join(" ");

  const live = await callLiveLlm(prompt);
  if (live) {
    return { draft: live.text.replace(/^["']|["']$/g, ""), mode: live.provider };
  }

  // Varied coastal mock generator with combinatorial phrasing so drafts never repeat identically
  const openers = [
    "Stopped by CHAR right along the Chennai shore and had a genuinely memorable evening.",
    "Spent sunset at CHAR by the beach and left already planning our next visit.",
    "CHAR nails that laid-back Chennai beachfront energy from the moment you sit down.",
    "Finally checked out CHAR on the sand this evening and it completely lived up to the buzz.",
    "Such a refreshing coastal hangout—CHAR hits the sweet spot between great grill food and sea breeze.",
    "Dropped into CHAR with friends around golden hour and stayed way longer than planned.",
    "Loved unwinding at CHAR with the sound of the waves right beside our table.",
    "One of the most relaxing beachfront spots in Chennai right now.",
  ];

  const highlightPhrases: Record<string, string[]> = {
    Food: [
      "The charcoal-grilled plates came out smoky, fresh, and packed with coastal spice.",
      "Everything off the grill had awesome char and balanced Chennai flavors.",
      "The seafood and skewers tasted freshly cooked over real embers.",
      "Loved how crisp and well-seasoned the food truck bites and grills were.",
    ],
    "Sea View": [
      "Watching the sunset hues fade over the Bay of Bengal made the whole meal feel special.",
      "The uninterrupted ocean view and cool evening breeze are hard to beat.",
      "Sitting right by the shoreline as the sky turned orange was pure magic.",
      "You cannot ask for a better sea-view backdrop for dinner in Chennai.",
    ],
    Service: [
      "The crew was warm, quick to check in, and genuinely welcoming.",
      "Staff kept things moving smoothly even as the sunset crowd picked up.",
      "Super attentive team at both the tables and the truck counter.",
      "Everyone on shift made us feel right at home without hovering.",
    ],
    Ambience: [
      "The warm lighting, beach seating, and easygoing coastal vibe set a wonderful mood.",
      "Relaxed, breezy atmosphere that works just as well for a quiet date or a group hangout.",
      "Tasteful beachfront setup that feels breezy and unhurried.",
      "Golden-hour ambience on the sand made it easy to lose track of time.",
    ],
    Drinks: [
      "Their chilled sunset mocktails and tender coconut coolers were super refreshing in the sea air.",
      "The passionfruit and hibiscus cooler paired brilliantly with the smoky grills.",
      "Cold, bright coastal drinks that hit the spot right after a walk on the sand.",
      "Loved the house mocktails—balanced, icy, and not overly sweet.",
    ],
  };

  const closers = [
    "Will definitely be back before next weekend.",
    "Easy recommendation if you want good food by the water.",
    "Already looking forward to our next sunset dinner here.",
    "Worth the drive down the coast every single time.",
    "A solid go-to whenever we crave smoky grills by the sea.",
  ];

  const selectedBits = highlights
    .slice(0, 2)
    .map((h) => pick(highlightPhrases[h] || highlightPhrases.Food));

  const draft = `${pick(openers)} ${selectedBits.join(" ")} ${pick(closers)}`;
  return { draft, mode: "mock" };
}

/**
 * Classifies sentiment & topics and drafts a warm, coastal-tone owner reply
 * for synced Google Business Profile reviews (never includes promos or discounts).
 */
export async function analyzeAndDraftReviewReply(params: {
  reviewerName: string;
  rating: number;
  comment: string;
}): Promise<ReviewAnalysisResult> {
  const firstName = (params.reviewerName || "there").split(/\s+/)[0];
  const lower = (params.comment || "").toLowerCase();

  // Heuristic baseline topics + sentiment
  const detectedTopics = new Set<string>();
  if (/prawn|fish|snapper|chicken|paneer|grill|food|calamari|dessert|tres leches|tasty|spice|salty/.test(lower))
    detectedTopics.add("Food");
  if (/view|sea|beach|ocean|sunset|breeze|waves|sand/.test(lower))
    detectedTopics.add("Sea View");
  if (/staff|service|crew|friendly|server|rude|polite|counter/.test(lower))
    detectedTopics.add("Service");
  if (/vibe|ambience|music|cushion|seating|atmosphere|lighting/.test(lower))
    detectedTopics.add("Ambience");
  if (/drink|mocktail|cooler|coconut|cocktail|ice|warm/.test(lower))
    detectedTopics.add("Drinks");
  if (/wait|slow|minutes|delay|late|crowd|rush/.test(lower))
    detectedTopics.add("Wait Time");
  if (/clean|dirty|wipe|table|hygiene|sand|mess/.test(lower))
    detectedTopics.add("Cleanliness");
  if (detectedTopics.size === 0) detectedTopics.add("Food");

  const fallbackSentiment: "positive" | "neutral" | "negative" =
    params.rating >= 4 ? "positive" : params.rating === 3 ? "neutral" : "negative";

  const prompt = [
    `You are the owner of CHAR, a beachfront grill restaurant & food truck in Chennai.`,
    `Analyze this Google review and respond ONLY with strict JSON: {"sentiment":"positive|neutral|negative","topics":[...],"reply":"..."}.`,
    `Allowed topics: ${KNOWN_TOPICS.join(", ")}.`,
    `Review by ${params.reviewerName} (${params.rating}/5 stars): "${params.comment || "(No comment)"}"`,
    `Reply guidelines: warm, coastal, personal, 2-3 sentences max, address specific feedback honestly.`,
    `STRICT RULE: NEVER include discounts, coupons, vouchers, promo codes, or free items in the reply.`,
  ].join(" ");

  const live = await callLiveLlm(prompt);
  if (live) {
    try {
      const cleaned = live.text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned) as {
        sentiment?: string;
        topics?: string[];
        reply?: string;
      };
      const sentiment =
        parsed.sentiment === "positive" ||
        parsed.sentiment === "neutral" ||
        parsed.sentiment === "negative"
          ? parsed.sentiment
          : fallbackSentiment;
      const topics = Array.isArray(parsed.topics)
        ? parsed.topics.filter((t) => KNOWN_TOPICS.includes(t))
        : Array.from(detectedTopics);
      if (parsed.reply) {
        return {
          sentiment,
          topics: topics.length ? topics : Array.from(detectedTopics),
          aiReplyDraft: sanitizeOwnerReply(parsed.reply),
          mode: live.provider,
        };
      }
    } catch {
      // Fall back to structured coastal draft
    }
  }

  let draft: string;
  if (params.rating >= 4) {
    const greetings = [
      `Thank you so much, ${firstName}!`,
      `So glad you spent your evening with us, ${firstName}!`,
      `Appreciate the kind words, ${firstName}!`,
    ];
    const middles = [
      "Hearing you enjoyed the coastal grill flavors and ocean breeze makes our whole crew's night.",
      "Our kitchen and beachfront team love bringing golden-hour food and sea views together.",
      "Nothing beats hosting guests on the sand while the charcoal grill is firing.",
    ];
    const closers = [
      "We look forward to welcoming you back to CHAR soon.",
      "See you by the waves again soon!",
      "Come catch another Chennai sunset with us anytime.",
    ];
    draft = `${pick(greetings)} ${pick(middles)} ${pick(closers)}`;
  } else if (params.rating === 3) {
    draft = `Hi ${firstName}, thank you for visiting CHAR and sharing candid feedback with us. We are glad parts of your beachfront visit stood out, and we are reviewing your notes with our kitchen and floor shift leads to tighten things up. We hope to welcome you back for a smoother sunset experience soon.`;
  } else {
    draft = `Hi ${firstName}, we are genuinely sorry your visit to CHAR did not reflect the warm hospitality and freshness we hold ourselves to. We have shared your feedback directly with our on-duty manager to address this immediately. Thank you for letting us know so we can do better.`;
  }

  return {
    sentiment: fallbackSentiment,
    topics: Array.from(detectedTopics),
    aiReplyDraft: sanitizeOwnerReply(draft),
    mode: "mock",
  };
}
