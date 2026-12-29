# CHAR — Smart QR Menu, Offers & AI Reputation Platform

> **Good Food · Sea Views · Sunset Hues** — Single-client web platform for **CHAR**, a beachfront grill restaurant and food truck in **Chennai, Tamil Nadu, India**.

---

## Architecture & Routes

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **PostgreSQL** (PgBouncer-compatible pooling), and **Upstash Redis** (with automatic local in-memory fallback).

| Route | Role | Purpose |
| :--- | :--- | :--- |
| `/menu?table=<CODE>` | Public Guest | Zero-popup mobile hub: **Menu** (live WebP dishes, `₹` pricing, `Sold Out` state), **Offers** (10-digit phone pass, visits progress, opaque `CHAR-XXXX` Member QR, vouchers), and **Review** (coastal AI Review Helper + private manager-alert feedback with Google policy soft-routing). |
| `/staff` | Staff (`role IN ('staff','admin')`) | Installable Cashier Counter PWA (`manifest.json` — *CHAR Staff*). PIN login, `html5-qrcode` camera scanner + phone lookup, transactional `+1 Visit` (`SELECT ... FOR UPDATE`), and single-use `Redeem Voucher`. |
| `/admin` | Owner (`role = 'admin'`) | Menu CMS with WebP upload & Cloudflare Cache Purge, QR Zone & Table Sticker export (high-DPI PNG & SVG), Offers rules + rotating Staff PIN + audit log, Google Reviews AI Reply inbox, Private Feedback inbox, WhatsApp Promo Audience CSV export, and IST Analytics Dashboard. |

---

## Quick Start (Local Development)

### 1. Start PostgreSQL
```bash
docker run -d --name char-postgres \
  -e POSTGRES_USER=char \
  -e POSTGRES_PASSWORD=char_dev_password \
  -e POSTGRES_DB=char_db \
  -p 5432:5432 postgres:16-alpine
```

### 2. Configure Environment
```bash
cp .env.example .env.local
```
All external integrations (Cloudflare Cache Purge, S3/R2 WebP media, Upstash Redis, Gemini/OpenAI LLM, Google Business Profile API, and Meta WhatsApp Cloud API) automatically fall back to working local mock adapters when their env vars are omitted.

### 3. Install, Migrate & Seed
```bash
npm install
npm run db:migrate
npm run db:seed
```

**Seeded Demo Credentials:**
- **Owner (`/admin`):** `owner@charchennai.in` / `CharOwner2026!`
- **Cashier (`/staff`):** PIN `2468` (or `7391`)
- **Sample Table QRs:** `BC-01`..`BC-04` (*Beach Cushions*), `DT-01`..`DT-06` (*Dining Tables*), `TC-01`..`TC-02` (*Truck Counter*)
- **Sample Member Pass:** Phone `9840119842` / Member QR `CHAR-9842` (4 of 5 visits, active voucher ready)

### 4. Run Web Server & Background Workers
```bash
# Terminal 1 — Next.js App & API
npm run dev

# Terminal 2 — Background Workers (5-10s scan flusher, GBP sync, alerts, IST rollup, Phase 2 promos)
npm run worker
```

---

## Production Deployment

### Option A: Google Cloud Run (`.cloud.run`)
1. Connect a managed PostgreSQL database (`DATABASE_URL`) and Upstash Redis (`REDIS_URL`).
2. Build locally (`npm run build`), keep `.gcloudignore` intact, and deploy with `gcloud alpha run deploy` targeting Node.js 22 (`--base-image=nodejs22`), binding `$PORT` automatically (`npm start` runs `next start -H 0.0.0.0`).
3. Map a custom `<subdomain>.cloud.run` domain via `gcloud alpha run domain-mappings create`.

### Option B: Render (Singapore) or Railway (Singapore)
Optimized for ~40–50 ms latency to Chennai:
1. **Database:** Provision PostgreSQL in **Singapore** (enable PgBouncer transaction pooling) and set `DATABASE_URL` + `PGSSL=true`.
2. **Redis:** Create a free **Upstash Redis** database in Singapore and set `REDIS_URL`.
3. **Web Service:**
   - Build command: `npm ci && npm run build`
   - Release / Pre-deploy command: `npm run db:migrate`
   - Start command: `npm start`
   - Health check path: `/api/health`
4. **Background Worker Service:**
   - Start command: `npm run worker`
5. **Cloudflare Edge CDN:** Point DNS through Cloudflare (proxied), cache `/menu` & `/api/menu`, and configure `CLOUDFLARE_ZONE_ID` + `CLOUDFLARE_API_TOKEN` so `/admin` saves purge edge cache in 1–2 seconds.

---

## Quality & Security Guardrails
- **Indian Phone Normalization:** Strips non-digits and leading `91` (length 12), validates 10-digit Indian mobile numbers, and stores normalized `+91` internally.
- **Opaque Member QR:** Encodes only `member_code` (e.g., `CHAR-9842`)—never raw phone numbers.
- **Transactional Concurrency:** `+1 Visit` and `Redeem Voucher` execute inside PostgreSQL transactions using `SELECT ... FOR UPDATE` row locks, enforcing cooldown windows, minimum bill rules, voucher expiry, and IST valid weekdays.
- **Google Maps UGC & Meta Compliance:** Vouchers come strictly from verified visits/bills (never reviews); AI drafts vary on every request; negative feedback soft-routes a secondary Google review link; WhatsApp opt-in checkboxes default to unchecked and persist `whatsapp_opt_in` + `opt_in_at`.
