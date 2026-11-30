# APEX

APEX is a JUPEB study dashboard for Mathematics, Physics, Chemistry, and Biology. It helps students track syllabus topics, build study plans, complete assessments, and review personalized academic guidance.

## Project structure

- `client/` — React and Vite web app
- `src/` — Express API and MongoDB models
- `data/syllabus-archive.json` — syllabus archive used by the optional import script
- `scripts/` — syllabus import and credential-scan commands
- `tests/` and `integration/` — automated checks
- `render.yaml` — Render API service configuration
- `vercel.json` — Vercel frontend build and API proxy configuration

## Run locally

Requirements: Node.js 22 or newer, npm, MongoDB, and at least one approved AI provider key for AI features.

1. Copy `.env.example` to `.env` and set the values for your local database and AI provider.
2. From this folder, run `npm ci` and then `npm start` to start the API on port 5000.
3. In a second terminal, run `npm ci --prefix client` and `npm run dev --prefix client`.
4. Open the local Vite address shown in the terminal.

The Vite development server proxies `/api` and `/health` to the local API. Keep `.env` files out of Git.

## Deploy to staging

### Render API

Create a Render Blueprint from the project root using `render.yaml`. The service runs `npm ci` and `npm start`, and uses `/ready` as its health check.

Set these variables in Render's environment settings:

- `MONGODB_URI` — dedicated staging MongoDB Atlas connection string
- `JWT_SECRET` — newly generated random secret with at least 32 characters
- `CLIENT_URL` — exact HTTPS origin assigned to the Vercel site
- `GROQ_API_KEY` — staging Groq API key
- `CONTENT_EDITOR_EMAILS` — comma-separated emails eligible for explicit editor provisioning (not automatic registration privileges)

`NODE_ENV` and `APP_TIME_ZONE` are set by `render.yaml`. Keep secret values in Render's environment settings; never place them in the source or Vercel variables.

### Vercel frontend

Create a Vercel project from the project root. `vercel.json` installs the client dependencies, builds `client/`, publishes `client/dist/`, proxies `/api/v1`, `/health`, and `/ready` to Render, and sends app routes to the frontend entry page.

The proxy currently points to `https://apex-api-anjola.onrender.com`. Confirm that this is the hostname Render assigns. If it differs, update the three destinations in `vercel.json` before deploying Vercel. Then set Render's `CLIENT_URL` to the exact Vercel HTTPS origin and redeploy the API. Leave `VITE_API_URL` unset so the browser uses the same-origin proxy.

Restrict staging access with the access controls available on the selected hosting plans. Configure Atlas network access for the Render service using the narrowest supported rule; do not allow access from every IP address.

## Syllabus import

Review `data/syllabus-archive.json` against the current official syllabus before importing it. To validate without database writes, run `npm run syllabus:dry-run`. To merge it into the database, configure `MONGODB_URI` and run `npm run syllabus:import` intentionally. The import is not part of deployment and does not run automatically.


### Expanded JUPEB syllabus
Run `npm run seed:validate` from the backend root, then back up MongoDB and run `npm run seed:apply`. Existing topics are matched by exact normalized name; unmatched topics are retained or appended. Review near-duplicate names manually. The additional 16 subjects are provisional outlines, not verified official syllabuses. No live database migration is performed by deploying this code.

### Provision editor access
Register the account, confirm ownership, and set CONTENT_EDITOR_EMAILS and MONGODB_URI in a trusted backend environment. Preview with `npm run editor:provision -- you@example.com admin`, then apply with `npm run editor:provision -- you@example.com admin --apply`. Sign in again. Public registration always creates student accounts.

## Groq + Cloudflare AI reliability update

All five generation services share `src/services/aiRouter.js`: academic analysis, academic overview, daily assessment, objective/revision practice, and AI study plans. The router uses Groq first and Cloudflare second by default (configurable), skips missing credentials, temporarily skips busy or failing providers, respects Retry-After, and tries the next eligible provider on upstream failures or invalid academic output. Groq strict JSON validation failures get one JSON-object repair attempt. Cloudflare uses JSON mode on the default model and can retry once without JSON mode after a 400; both responses must pass application validation. Existing Zod checks, covered-topic filtering, selected subjects, grading, and study schedule rules remain unchanged. Valid partial question batches can be retained if no provider returns a full batch.

### Render configuration

Open the existing Render backend service, select **Environment**, and add the following variables. Existing MongoDB, JWT, origin and frontend configuration should remain unchanged. No database migration or syllabus reseed is necessary for this update.

| Variable | Value or source |
|---|---|
| `GROQ_API_KEY` | https://console.groq.com/keys |
| `CLOUDFLARE_API_TOKEN` | https://dash.cloudflare.com/ — Workers AI permission |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `AI_PROVIDER_ORDER` | `groq,cloudflare` |
| `AI_APPROVED_PROVIDERS` | `groq,cloudflare` only after eligibility and privacy/terms review; otherwise restrict to approved providers |

The model defaults and timeout settings are listed in `.env.example`. Set model overrides if your account does not support the defaults. Groq and Cloudflare billing/quota rules are controlled by their respective accounts, not the application. Do not enable paid billing if you require free-only usage. Never paste actual API keys in Git, Vercel, or chat. Rotate exposed credentials.

**Student privacy:** Before enabling any backup for real student requests, review provider terms (including retention, data use, age restrictions and cross-border processing), your privacy notice, and applicable student-data requirements. Student free-text and academic records may be personal even without names; do not approve an unsuitable provider. Synthetic smoke testing does not require approving a provider for student use. Review existing Groq use too. Set `AI_APPROVED_PROVIDERS` to the comma-separated names that are actually approved. Merely adding a key does not approve a provider. Other provider names are ignored, even if old environment variables remain configured.

### Verification and operation

1. Run `npm ci`, `npm run check`, `npm test` and `node scripts/check-secrets.mjs`.
2. With credentials in a local `.env` (or secure staging environment), run `npm run ai:check`. Both providers are tested independently across four AI response types using synthetic academic data; missing credentials are reported as NOT CONFIGURED. This command makes real API requests and may consume quota.
3. In staging, test daily assessment (5 questions), objective practice (10), revision (5), academic overview (four sections), academic analysis, and 7/30-day study plans. Confirm only selected/covered topics are returned and no answer is exposed before submission. Simulate upstream failures and verify fallback. Do not deploy to student-facing production until these tests pass.
4. Inspect Render logs for `AI provider success` and `AI provider failure`. The router logs only feature, provider, model, timing, status and sanitized error code, not prompts, outputs, or keys.

Circuit breaker state and concurrency are process-local and reset on restart. A call has a bounded timeout; multi-batch and monthly operations can still take longer than a single request. Hosting proxy timeouts and free-tier quotas may still affect availability. The router does not guarantee academic correctness or uninterrupted service. No live provider call or full dependency-based integration test is claimed by the supplied package.
