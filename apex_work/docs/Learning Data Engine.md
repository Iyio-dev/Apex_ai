# APEX — Subject Policy and Learning Data Engine

**Release source:** APEX Adaptive Learning Update, 1 December 2026. This package is a new source candidate, not a deployed release. The code maintains existing Groq/Cloudflare routing, user sessions, adaptive question generation and the full syllabus.

## 1. Changes in the subject-selection architecture

- The authoritative backend policy is `src/services/subjectPolicy.js`. A valid profile has **three or four distinct subjects** from the existing subject catalogue. The UI mirrors those bounds in `client/src/lib/subjectPolicy.js`, with a parity test. Invalid counts and duplicates are rejected by the API and model. Syllabus lookup respects the selected subjects, using the existing case/spacing/programme normalization.
- Existing four-subject users remain valid; new users choose three or four. Profiles are not silently truncated. No syllabus reseed or subject-data migration is required.
- A learner who removes a subject retains their original plans, completed assessments and progress documents. Current study views exclude removed topics. Completed daily histories stay accessible. Existing behavior intentionally retains the daily uniqueness rule: an unfinished daily assessment containing a removed subject may block that day's new assessment until the next day. The profile page warns about this.
- Practice and personalized plans recheck current topic scope after AI generation before saving. The daily generator checks current scope before persistence and before returning the record. This is an additional guard, not a distributed transaction across profile and assessment collections; an extremely narrow concurrent profile-change race remains possible. Current student access checks still apply.
- The four multiple-choice options, five daily/revision questions, adaptive topic-question count and four overview sections are unchanged.

## 2. Data architecture

```
Groq / Cloudflare → existing validators → existing feature services
                    |                     |
                    |                     +→ Assessment (daily questions + answers)
                    |                     +→ AIPractice (revision / topic questions + answers)
                    |                     +→ StudyPlan, AcademicOverview, TopicProgress, Activity
                    |                     +→ LearningAnalysis (validated output, 90 days)
                    +→ LearningAIEvent (provider diagnostics, 90 days)

Assessment + AIPractice ──→ read-time question corpus ──→ admin explorer / review
                       └──→ recent learner evidence ──→ plan / daily / overview / analysis

Admin review ──→ LearningQuestionReview ──→ approved JSONL export
                                       └──→ explicit, idempotent Question bank promotion
```

The original question, options, answer key, explanation, submitted answer, score and objective are stored in the canonical assessment records. Historical generated questions appear in the explorer without backfill. The engine counts **question occurrences**, not distinct questions or distinct students. Older records missing topic metadata are labeled Unknown and can still be inspected; they cannot be approved against a nonexistent syllabus topic. Add a new manual example tied to a verified topic instead. Legacy question-bank-only assessments that never stored question snapshots are not part of the generated corpus; the existing question bank remains accessible.

For new generated questions, the engine retains the matched topic and subject snapshot. Adaptive partial batches appear as `generating`; only finalized (ready/submitted) questions can be approved. AI outputs that were not accepted and persisted by existing assessment validation do not appear as question records. Raw prompt/response logging is deliberately not implemented.

### New MongoDB collections

| Model | Purpose | Retention |
| --- | --- | --- |
| `LearningQuestionReview` | Stable source key, curated academic copy, approval/rejection, reviewer, timestamp, difficulty, tags, notes and duplicate fingerprint | Until operator removes it under the applicable retention policy |
| `LearningAIEvent` | Provider, model, feature, attempt outcome, elapsed time, HTTP/error code, request count, reported token counts | 90-day TTL, with normal MongoDB TTL cleanup delay |
| `LearningAnalysis` | User-owned validated analysis output and selected subjects (not raw prompt) | 90-day TTL |

Existing assessment and syllabus collections have additive fields/indexes. Unique sparse `Question.learningSourceKey` prevents duplicate bank promotion. An approved-question fingerprint detects equivalent question text and option permutations within a topic; it does not detect paraphrases or semantic duplicates. Reviews keep the original student score intact. Revoking approval removes it from future approved exports; a previously promoted bank item is independent and should be updated/removed through the existing question bank if needed. Promotion does not replace the bank item on repeated calls. No automatic reuse of curated questions in live AI assessments or automatic model training is included.

Editorial writes initialize the required unique indexes and fail closed if the database cannot create them. No `syncIndexes` or destructive migration is used. Before rollout, ensure MongoDB can create indexes on the new collections and additive indexes on existing collections. On a large dataset, schedule index builds and monitor database load.

### Performance evidence for learners

`loadEvidence.js` reads up to 20 recent submitted daily assessments and 20 recent submitted AI practice attempts for the authenticated learner, then restricts to currently selected/covered topics. It computes correct/answered counts and observed accuracy from saved original answer keys and selections; missing or invalid answers are excluded. A topic is flagged for extra practice only after at least three answered questions and accuracy below 60%. This is a heuristic, not a validated mastery model. It contributes to daily topic priority and study-plan candidate priority; the AI plan, overview and analysis prompts include the aggregate evidence and sample size. The guided plan UI displays available evidence. No cross-student responses or raw answers are sent to the provider for this evidence feature. If evidence is unavailable, original syllabus/profile personalization continues.

### AI telemetry

New provider-attempt records are written after the shared router validates or rejects a provider result. A repair retry is counted in the same provider-attempt event (`requests` is 1 or 2); fallback providers have separate events. Partial usable batches are distinguished from validated full responses. Provider events are best effort (bounded write wait and concurrency), so counts are recorded attempts rather than an accounting-grade total. A process crash, DB outage or missing provider configuration can leave no event. Token counts are only those reported by the provider and may omit failed/repaired requests. Existing AI history is not reconstructed from old logs. Analysis output persistence is also best effort; do not claim complete telemetry coverage.

## 3. Admin workspace

Sign in with an existing account whose MongoDB `User.role` is **admin**. The sidebar now includes **Learning data**, and the Content admin page links to `/admin/data`. Student and `content_editor` roles are rejected by the server, not just hidden in the interface. If your current account is only `content_editor`, use the existing documented provisioning command with an authorized email:

```
npm run editor:provision -- your-authorized-email@example.invalid admin
npm run editor:provision -- your-authorized-email@example.invalid admin --apply
```

First command is a preview; second changes role and revokes old sessions. Sign in again. `CONTENT_EDITOR_EMAILS` must already authorize that email. Never change role through a public API or use another person's account.

- **Overview**: stored question counts, answered/correct counts, observed accuracy, reviewed examples, provider diagnostics, plans/sessions/completion, profiles by subject count, and top 100 topic performance groups. Date filters use UTC creation dates; reviews use review date. Current profile/progress/bank totals are not historical snapshots.
- **Question Explorer**: original generated question, options, correct key, selected option (only for submitted attempts), correctness, explanation, objective, source and state. Search and filter by subject, source, difficulty, review status, assessment status, result and date. Search includes topic name; the API additionally supports exact topic ID filtering. Pagination is server-side, capped at 50 rows/request, with bounded aggregation time.
- **Reviewed Dataset**: edit a separate copy, approve/reject/revoke, attach tags, difficulty and private notes. Add manual questions mapped to a syllabus topic. Export the approved entries **on the currently displayed page** as JSON Lines (one object per line). Export excludes original attempt identifiers, submitted answers, reviewer IDs and private notes. Page through filters to export more. Promotion sends an explicitly approved copy to the existing bank; bank entries remain independently editable.
- **AI Requests**: filter provider, feature, outcome and UTC dates; view duration, request count, reported tokens and diagnostic code. No raw prompt, response, student ID or credentials are included.

## 4. API surface

All routes require a valid session and server-side `admin` role. Write routes are rate limited and follow the existing cookie-origin policy. Base: `/api/v1/admin/learning-data`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/access` | Admin capability check |
| GET | `/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Aggregate metrics |
| GET | `/questions` | Filtered paginated original questions |
| GET | `/dataset` | Filtered paginated curated copies, approved by default |
| GET | `/ai-events` | Filtered paginated provider metadata |
| PUT | `/reviews/:key` | Save editorial copy/status |
| POST | `/dataset` | Add an approved manual example |
| POST | `/dataset/:key/promote` | Idempotent approved-copy bank promotion |

The source key is an opaque occurrence reference (`source:assessment-id:index` or `manual:object-id`); it is not a student ID, but is still restricted to administrators. Query and body validation reject unknown fields, MongoDB operators, invalid dates, oversized pages, invalid grading keys, duplicate options, invalid review states and missing approval confirmation.

## 5. Privacy and training governance

This is a collection/review/evidence layer, not a newly trained model. APEX is an educational service, potentially serving minors. Treat stored academic records as private: limit administrators, secure MongoDB, avoid exposing student identities, review applicable privacy/consent and retention requirements, and do not send student-derived datasets to external fine-tuning services without a lawful basis, appropriate notice/permission and a review of provider terms. Generated text may still accidentally contain identifying details; the prompt instructs providers not to include these, and the reviewer must check and remove them before approval. Approval also requires academic accuracy, syllabus alignment and rights to reuse the question. Model-generated answer keys are not independently guaranteed correct.

The engine does not expose student names/emails, raw interview answers, credentials or raw AI prompts in the new admin views. It does expose assessment question occurrences and selected option indices to trusted administrators. That is pseudonymized educational data, not guaranteed anonymous. Raw student records already stored by Apex remain subject to the original privacy and deletion procedures. Review copies are separate from account records; operators should include these collections in retention and data-subject request procedures. No new external provider or model training job is enabled.

## 6. Deployment and release gate

1. Back up MongoDB Atlas and the current Git branch. Test on a **staging database**, not the student-facing database. Do not run a syllabus seed/reset for this update.
2. Apply the complete source package or changed-files patch to the matching December 1 base. Review the change manifest. Keep your current secure Render/Vercel environment variables. No new API secret is required.
3. Install and run the following in the source root with Node 22 and a disposable local MongoDB 7+ for the integration suites:

```
npm ci
npm ci --prefix client
npm run check
npm test
node --test integration/student.mjs integration/learning-data.mjs
npm run build --prefix client
node scripts/check-secrets.mjs
```

   Integration suites create random local databases and remove them afterward; they intentionally never read the deployment URI. Verify the new collections/indexes and that assessment history is present. Smoke-test student, content editor and admin permissions, the 3/4 selection, a three-subject plan, daily assessment, topic/revision practice, overview, analysis, review/dedup/promotion/export and mobile/light/dark layouts. Run `npm run ai:check` separately only with approved provider credentials and synthetic data. It makes real requests and can consume quota.
4. Deploy the backend first, confirm `/health` and `/ready`, then deploy the frontend (the old frontend still accepts four subjects). Confirm that the data-engine routes work for a true admin. The frontend and backend must be on compatible versions before enabling three-subject profiles.
5. Rollback: the old application rejects three-subject profiles. **Do not roll back to the old four-only backend once students have created three-subject profiles** without first planning a compatibility fix; do not automatically add or delete subjects. Keep the new additive collections/records intact during rollback. Disable new admin routes if needed without erasing data.

## 7. Verification in this environment

See `docs/Verification.txt`. The candidate has not been executed against a real MongoDB database, live provider, browser, or deployed site here. Dependency installation is blocked by unavailable package downloads/cache; do not consider it production-certified until the blocked tests and deployment checks pass.
