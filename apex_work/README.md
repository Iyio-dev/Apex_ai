# APEX

APEX is an academic planning workspace for JUPEB, JAMB and WAEC students. It helps learners organize syllabus topics, build study plans, complete assessments and review personalized academic guidance.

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

Create the Vercel project with `apex_work/` as its Root Directory to use `vercel.json`. It installs the client dependencies, builds `client/`, publishes `client/dist/`, proxies `/api/v1`, `/health`, and `/ready` to Render, and sends app routes to the frontend entry page. If the Vercel Root Directory is instead `apex_work/client/`, that folder's `vercel.json` has equivalent routes and the same Render API target, with build paths relative to the client directory.

Both Vercel configs proxy to the connected live Render `Apex` service at `https://apex-k15z.onrender.com`. The `render.yaml` Blueprint is separately named `apex-api-anjola`; do not point the frontend at a Blueprint-created service unless that service is intentionally selected and its actual URL is confirmed. Set Render's `CLIENT_URL` to the exact Vercel HTTPS origin and redeploy the API when that value changes. Leave `VITE_API_URL` unset so the browser uses the same-origin proxy.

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
3. In staging, test daily assessment (5 questions), objective practice (adaptive syllabus-based question count), revision (5), academic overview (four sections), academic analysis, and 7/30-day study plans. Confirm only selected/covered topics are returned and no answer is exposed before submission. Simulate upstream failures and verify fallback. Do not deploy to student-facing production until these tests pass.
4. Inspect Render logs for `AI provider success` and `AI provider failure`. The router logs only feature, provider, model, timing, status and sanitized error code, not prompts, outputs, or keys.

Circuit breaker state and concurrency are process-local and reset on restart. A call has a bounded timeout; multi-batch and monthly operations can still take longer than a single request. Hosting proxy timeouts and free-tier quotas may still affect availability. The router does not guarantee academic correctness or uninterrupted service. No live provider call or full dependency-based integration test is claimed by the supplied package.

## December 1 — responsive workspace and student activity history

This release combines the November 30 Groq/Cloudflare base, AI Quality Patch and December 1 Question Generation Fix with the new workspace. It introduces a private `Activity` Mongoose model with indexes for user and user/category history. No environment changes, new dependencies, or syllabus reseeding are required. Deploy the backend before the frontend.

- `GET /api/v1/academic/activity?limit=15&offset=0&category=plans` returns the signed-in student's events, newest first, and pagination metadata. Category is optional; values: profile, plans, assessment, progress, analysis. A user cannot choose another user ID.
- Server-confirmed profile updates, study plan and session changes, topic ratings, daily generation/submission, generated practice and submissions, and AI reports create events. Daily generation is logged only when a new record is saved, not on repeated opens. The timeline does not store answers, prompts, feedback, account credentials or IPs. Failed academic operations do not create success records. Log writes are best effort, not a transactional audit ledger.
- The activity page is filterable and paginated; the overview shows five recent entries. Old academic data is unchanged; the timeline starts recording after this deployment, without invented or reconstructed historical events. Existing progress statistics still show the student's previous saved work.
- Shared mobile navigation, responsive card grids, student welcome panel, daily readiness states, progress bars, inline retry states on the redesigned pages and light/dark styles were updated. Existing learning and AI flows remain in place.

### Verification and deployment

Local verification for this update: `node --test tests/activityEvents.test.js tests/learningStatistics.test.js tests/pagination.test.js` (12 tests passed); JavaScript syntax and six changed JSX files checked. Dependency installation could not finish in the isolated review environment (missing cached packages and registry fetch timeout), so a production build, authenticated browser run and MongoDB integration were not verified there.

On your machine: run `npm ci`, `npm test`, `npm run check`; then `cd client`, `npm ci`, `npm run build`. Deploy the API to Render first, then the Vite client to Vercel using existing production environment settings. Do not reseed. MongoDB will create the new collection on its first successful write (assuming normal collection-write permissions).

Before promoting to production, use a staging account: create a plan, complete a session, generate and submit practice, update a topic rating, generate an AI overview, and open Activity. Check the score/minutes, order, filters, next/previous page, persistence after reload and the recent feed on Overview. Verify that another test account cannot see those events and that failed submissions and repeat opens of the daily assessment do not create duplicate success events. At 320, 375, 768, 1024 and 1440 pixels, inspect navigation, cards and scrolling in both themes, including the existing plan and assessment forms.


## Dashboard guidance and persistent assessment history

- The main dashboard removes study-time and completed-session metric cards. The new navy carousel shows the **latest saved** AI Overview (Start, Stop, Reduce, Reinforce), not placeholder AI messages. It auto-rotates, pauses on hover/focus, supports manual arrows, dots and pause, and honors reduced-motion settings. Students without an overview get a link to generate one.
- Daily assessments remain five questions. Submitted reviews are rebuilt from the saved `Assessment.generatedQuestions` and ordered `answers` on every reload. The Assessments page now includes paginated daily history and topic/revision scores; completed daily history is still accessible after a change of academic profile. Old question-bank records without embedded question snapshots retain their score, but their missing text/explanation cannot be reconstructed. No answer key or explanation is returned before submission.
- Topic assessment generation no longer uses a 10-question target. Every stored topic objective, required skill, question type and subtopic objective/name is assigned a coverage ID. The model chooses question counts per section (up to five per provider request to avoid truncated JSON). The total is the sum of accepted questions over all coverage sections, not a fixed ceiling of ten. Coverage IDs and uniqueness are checked before a section can be saved; tags verify structural coverage, not independent pedagogical correctness. Only completed coverage becomes attemptable. Questions stay within the student's currently selected, lecturer-covered topic. Daily and past-topic revision remain fixed at five.
- A new objective assessment starts a persisted draft in `AIPractice`. The client calls the `/practice/:id/continue` endpoint once per section and shows coverage progress. On retry or reload the unfinished draft is reused, and completed sections are not discarded. A finished but unsubmitted new attempt can also be reopened. Incomplete student answer selections are not stored. A unique partial index for generating attempts and a versioned compare-and-set protect against concurrent generation writes. A per-user section rate limit remains for abuse protection. Large syllabuses may require many provider calls; check quotas and latency in staging. No new credentials, dependencies, or reseeding are required. MongoDB must be able to create the new AIPractice indexes; inspect index creation at deployment.
- `/practice/latest` provides the most recent saved score for each currently covered topic; `/practice/scores` returns paginated completed attempts across plans, including deleted plans, with the actual denominator and date. The student's previous scores can be opened in the relevant topic panel and in Assessments. Topic explanations remain available immediately after marking, but only scores are exposed in long-term topic history. Successful generation and submission are recorded in the Activity timeline.

### Verification and deployment
Deploy backend before frontend. Existing activity, syllabus, assessments, plans, and scores are retained. Use `npm ci` at the root and in `client`, then `npm test` and `npm run build` inside `client` with real installed dependencies. In this delivery the dependency cache is incomplete, so only selected dependency-independent unit tests and JavaScript/JSX syntax checks were run; no live provider, MongoDB, or browser checks were performed. In staging: use two test accounts; verify historical ownership, daily reviews after refresh and next day, no pre-submission answer keys, a simple and a broad syllabus topic, interruption/resumption across server restart, actual variable-length grading, the latest topic score after reload, carousel controls, and mobile/desktop light and dark mode. The code does not claim mathematical correctness of AI-generated questions based solely on coverage labels.

## Flexible subject combinations and Learning Data Engine (December 2026)

This candidate accepts three or four distinct subjects. Existing four-subject accounts remain valid. The new admin-only Learning Data workspace (`/admin/data`) provides historical generated question exploration, review/curation, manual examples, approved-page JSONL export, explicit bank promotion, topic-performance summaries and privacy-minimized provider telemetry. Recent in-scope submitted practice performance informs the student-facing AI features. No automatic model training, raw AI prompt logging, destructive reseed, or forced subject migration is performed.

Read [Learning Data Engine](docs/Learning%20Data%20Engine.md) for architecture, access, privacy, deployment and rollback instructions. Read `docs/Verification.txt` for actual test outcomes and blocked checks.

## Academic programmes

Profiles offer JUPEB (`general_jupeb`), OAU JUPEB (`oau_jupeb`) and JAMB / WAEC (`jamb_waec`). Both JUPEB options use the existing JUPEB syllabus and question bank. Maintain this content once in the OAU JUPEB admin entry. Lecturer coverage and upcoming topic flags apply only to OAU JUPEB. Other tracks include all available topics for the selected subjects. Legacy JUPEB records keep their OAU meaning. Topic ratings follow the topic ID across JUPEB tracks, while plans and assessments retain their own programme.

Add approved JAMB / WAEC subjects in Content admin by selecting **JAMB / WAEC** when creating a syllabus, or import a reviewed JSON archive with `programme: "jamb_waec"` on each subject record. Use the structure of `data/syllabus-archive.json`. Run `npm run syllabus:dry-run -- --file=/path/to/shared-syllabus.json` first. Import intentionally with `npm run syllabus:import -- --file=/path/to/shared-syllabus.json` after configuring the intended database. The checkout includes the JUPEB archive. Existing import rules preserve topic IDs for matching topic names.

All three tracks currently use the app's three-or-four-subject rule and multiple-choice assessments. Each student can open one daily assessment per date. If it belongs to a previous academic selection, the new selection becomes eligible for daily assessment tomorrow. Completed reviews remain in history.

### Admin import on Render Free

In APEX, sign in as an administrator and open **Content Admin → Syllabuses → Import JAMB / WAEC syllabus**. Select the reviewed JSON archive from your device and choose **Import syllabus**. The app uses its configured database connection and writes the JAMB / WAEC batch in one MongoDB transaction. Matching topic and subtopic IDs and unmatched entries are preserved. Once the import succeeds, the included subjects appear in the student profile picker.
