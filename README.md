# 1. Project overview
- **Project name:** CloudWise
- **Name / Roll no:** `<YOUR NAME>` / `<YOUR ROLL NUMBER>`
- **Problem chosen:** 2 - CloudWise (service-model and cost advisor)
- **Summary (15 words):** Recommends IaaS/PaaS/SaaS, compares monthly cloud costs and simulates elastic scaling.

# 2. System parameters
All values live in **`config/params.js`** (one file): target utilisation 70%, minimum instances 1, scale-up delay 1 hour, 720 hours per month, plus the full ABES Cloud rate card.
Instances in an hour = `ceil(rps / (capacity x 0.7))`, never below 1 (`instancesNeeded()` in `lib/engine.js`).

# 3. Technical architecture
![architecture](docs/architecture.png)

| Layer | Service | Runs on | Service model | Why |
|---|---|---|---|---|
| Frontend | Next.js (React) | Vercel Hobby | PaaS | We deploy code; Vercel manages servers, CDN, TLS |
| Backend | Next.js API routes | Vercel serverless functions | PaaS (FaaS) | Pay-per-request, auto-scales, no server to manage |
| Database | Neon Postgres | Neon cloud | PaaS (managed DBaaS) | Stores saved scenarios; scales to zero when idle |
| Storage | not needed | - | - | Only small JSON rows in Postgres |
| Source / CI | GitHub | github.com | SaaS | Public repo; each push auto-deploys |
| AI bonus | Hugging Face Inference | huggingface.co | SaaS | Optional plain-English parsing |

**Deployment model:** public cloud (free tiers). The app is **stateless**: no data in memory or on disk (the JSON-file fallback is used only when `DATABASE_URL` is empty, i.e. local development).

# 4. Proof of zero cost
Vercel Hobby (free), Neon Free (1 GB, scale-to-zero), GitHub (free), Hugging Face free token (optional).
**No card was entered and no paid plan or trial was started.**

# 5. Scaling to 800 users
If all 800 students open the app at once: pages are served by Vercel's CDN, and each `POST /api/estimate` is a short pure calculation (a few ms), so Vercel starts more function instances automatically (**elasticity**, on-demand self-service). **What fails first:** the database. Neon Free has limited connections/compute and wakes slowly after idle, so *saving/listing scenarios* would slow down first; `/api/estimate` keeps working because it never touches the database. Mitigations: pooled connection string, caching the list page, more database compute. Vercel's free function quota (100k calls) is the next limit; the project pauses, it is never billed.

# 6. Setup and API
```bash
npm install
cp .env.example .env.local     # optional locally; leave DATABASE_URL empty to use a local JSON file
npm run dev                    # http://localhost:3000
npm test                       # engine unit tests
```
**Variables (`.env.example`):** `DATABASE_URL`, `ROLL_NO`, `HF_TOKEN`.

| Endpoint | Description |
|---|---|
| `GET /health` | `{ "roll_no", "problem": 2, "commit", "status", "database" }` |
| `POST /api/estimate` | Workload JSON in, full cost breakdown out |
| `POST /api/scenarios` | Validate, compute and save; returns `{ id, url }` |
| `GET /api/scenarios` | List saved scenarios |
| `GET /api/scenarios/{id}` | One saved scenario |
| `POST /api/parse` | `{ "text": "..." }` -> form fields (AI bonus) |
| `GET /scenario/{id}` | Shareable scenario page (PDF export button) |
| `GET /compare?a={id}&b={id}` | Side-by-side comparison |
| `GET /how-we-decide` | Every recommendation rule |

**`POST /api/estimate` example**
```bash
curl -X POST https://YOUR-APP.vercel.app/api/estimate -H "Content-Type: application/json" -d '{
  "users": 800, "storageGb": 100, "dataOutGb": 50,
  "needsOsControl": false, "dataOnCampus": true, "customApp": true, "sharedWithOthers": false,
  "template": "college-erp"
}'
```
Send either `"curve": [24 numbers]` or `"template"` (`college-erp`, `food-delivery`, `exam-results`, `steady-api`). Response keys: `recommendation`, `costs.options[]` (compute, storage, transfer, total), `costs.mixedPlan`, `elasticity` (hours, wastePct, moneySavedMonthly, breachHours), `breakEven`. Errors return HTTP 400 with `{ "errors": [...] }`.

# 7. Important links
- Live demo: `<paste Vercel URL>`
- Health: `<URL>/health`
- GitHub: `<repo URL>`
- Demo video: `<link>`

# 8. Declaration
This work is my own individual work, done within the 48 hours, and I can explain every part.
AI tools used: `<declare here, e.g. an AI assistant helped generate and explain the starter code>`.
