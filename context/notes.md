# Project notes

- Future APEX work begins by reading the four context files. Record requested changes in proposed features before implementation and update the project records when the work is complete. See [the project workflow](../AGENTS.md).

- The first expansion will offer OAU JUPEB and a combined JAMB / WAEC track. Tertiary curricula are deferred until syllabus content is available.
- The current profile uses a free-text programme field. Syllabus lookup already matches by programme and subject, but lecturer-coverage checks and JUPEB-specific AI instructions are spread across student features. A profile selector alone would leave those flows tied to OAU rules.
- Cross-feature compatibility checks are now part of the project workflow. The programme review identified separate curriculum filters, a per-user-per-day assessment constraint, and a subject-only overview lookup. See the compatibility table in the proposal.

- Both tracks currently use the existing three-or-four-subject rule and shared multiple-choice practice. The JAMB / WAEC catalogue is loaded from database syllabus records, while OAU still uses lecturer coverage.
- Existing assessments stay in history, and current plans and overview lookups are programme-scoped. The one-daily-assessment-per-date index is retained. A switch after a daily assessment is opened makes the new selection eligible for daily practice tomorrow.
- Local tests used isolated MongoDB and synthetic question and syllabus records. The approved JAMB / WAEC archive is a separate rollout input.

- Imported a nine-subject, 106-topic shared outline locally. The official WAEC subject list verified the subject names, while detailed topic coverage used mirror references because the first-party archive returned 404. This outline is provisional for WASSCE until the current source documents can be checked.
- Admin upload uses the application’s existing MongoDB connection. It validates the supplied programme and does a non-destructive JAMB / WAEC merge in one MongoDB transaction. Render Shell access and database credentials in chat are unnecessary.

- Plan revision uses up to five distinct in-scope topics. Existing requests default to history. Recovery splits partial work and checks plan capacity over the next 30 days. Calculation checks catch specific concentration errors and conflicting keys. They cannot establish general scientific correctness.

- Plan revision supersedes the five-topic cap. Scoped reads distribute subtopics on legacy plans too. Activity coverage IDs distinguish repeated topics and regenerated plans.

- Live testing exposed overview validation failures and rate limits. Request one structured insight per category, then normalize for existing consumers.

- Both interviews derive suggestions in the browser from their existing scoped context. Display topic scores only with at least three answers. Templates suggest goals and allow student edits before submission.

## Workspace polish
BrandMark uses the device month. The guided planner stays mounted inside details to preserve drafts on collapse. Existing profile, dashboard, plan and overview API contracts and stored records are unchanged.

- Product-facing title: “APEX | Study Planner for JUPEB, JAMB & WAEC”. Keep the student logo in the reusable BrandMark component, including loading states.


## Public landing and search improvements

- The public landing page now explains the supported OAU JUPEB and shared JAMB / WAEC study tracks and the current assessment, practice, planning, progress, and academic AI guidance features in student-facing language.
- Search setup includes title and description metadata, a canonical homepage, Open Graph/Twitter metadata, Organization and WebSite structured data, a favicon, robots.txt, and a sitemap with the canonical homepage.
- Social profile links are intentionally pending. The owner asked to discuss the exact personal and APEX profile URLs later; add only URLs they provide.
- Google determines whether to show particular snippets, sitelinks, and AI Overviews. These changes clarify page content and discovery hints but do not guarantee a specific search result.
- The GitHub API was used to inspect and update source. Local cloning failed TLS certificate validation, but both Vercel checks (client and apex-ai) passed on the merged commit. No separate automated test workflow ran.

## APEX PWA baseline decisions

- Keep current same-origin API proxy and HttpOnly cookie authentication for the PWA. Do not move session credentials to localStorage.
- Limit initial offline behavior to safe static shell/assets. Protected API responses and student writes remain network-dependent.
- Both repository Vercel configs now point to the live Render `Apex` service at `apex-k15z.onrender.com` for API, health and readiness routes. The active live project root and target have not been checked.
- Capacitor must be treated as separate follow-on validation because Android WebView cookie behavior and origin-security compatibility were not established by source inspection.
- Phase 1 was source inspection only. No build, tests, production checks or code changes were made.


## Vercel config alignment

- The root and nested client Vercel config files retain build paths relative to their respective Root Directory options and share the same three proxy destinations at `apex-k15z.onrender.com`.
- The nested client config uses `npm ci` because `client/package-lock.json` is present.
- The README tells operators which config applies to `apex_work/` versus `apex_work/client/`.
- JSON parsing and equality checks passed. No live Vercel settings or deployment were changed.


## Live host mapping

- Connected Vercel account shows two production projects from this repo: `apex-ai` (apex-ai-blue alias) and `client` (apexai.app / www.apexai.app). Both latest builds are Ready from the alignment commit.
- Connected Render account shows `Apex` at `apex-k15z.onrender.com` with recent live deployment and auto deploy enabled. The separate `Apex_ai` at `apex-ai-d7sd.onrender.com` is an older live release with auto deploy off. Vercel config now targets `Apex`.
- Project detail responses omit the Root Directory. Build logs show `npm ci` and Vite build, consistent with the client-root config, but do not establish the dashboard field conclusively.
- After correcting both proxies to `apex-k15z.onrender.com`, both Vercel production deployments reached Ready, and `/ready` through `apex-ai-blue.vercel.app` returned 200 with `database: connected`. The apexai.app domain itself was not independently health-checked because its request received a Cloudflare challenge.

## PWA Phase 2 notes

- The manifest's relative `id` and root `start_url` establish an app identity per origin. The Vercel aliases `apexai.app` and `apex-ai-blue.vercel.app` therefore remain separate install identities.
- PNG icons are generated from the shared APEX SVG mark: 192×192 any, 512×512 any, and 512×512 maskable with a full-bleed background and centered safe mark.
- Production asset checks passed on the Vercel alias and latest client deployment URL. Device installation and visual rendering on Android/iOS are still open. No offline behavior yet.


## PWA Phase 3 notes

- The service worker is registered only in production and its registration errors do not block app startup. It handles same-origin GET navigation and public static paths; API, health, readiness, non-GET and cross-origin traffic are not intercepted for caching.
- It caches the root shell and assets referenced by its HTML, plus the manifest and APEX icons. Student data and writes remain network-dependent. The offline status notice says so directly.
- Worker updates wait for the student to choose Reload. The current cache name is `apex-public-shell-v1`; bump it when changing cache rules so activation can remove the previous APEX shell cache.
- Both Vercel production worker paths returned HTTP 200 and builds were Ready. Offline behavior, cache boundaries in a browser, sign-out/account switching, and update activation still need runtime verification.


## PWA Phase 4 initial review

- Phase 4 is scoped only to `apex-ai-blue.vercel.app`. Avoid checks or deployment work on the other Vercel project or the custom domains unless the owner changes scope.
- The focused production `/ready` endpoint reports MongoDB connected. The unsigned root first showed the session-restoration loader while `/auth/me` returned the expected 401 JSON, then later loaded the public landing page. The cause of the delay is unknown.
- Login and registration rendered. Mobile layout code exists for landing, auth, and workspace bottom navigation, but no narrow viewport or standalone behavior was verified.


## PWA Phase 5 verification notes

- Focused production target: `apex-ai-blue.vercel.app` only. Manifest, worker, and icons served successfully; `/ready` reports connected database.
- Secure sign-in succeeded; session survived a reload; sign-out returned to the public landing; a post-sign-out visit to protected `/plans` redirected to `/login`. Signed-out `/auth/me` returned 401 as designed.
- Source auth design uses a 7-day HttpOnly cookie, Secure in production and SameSite=Lax. Logout increments `tokenVersion` and clears the cookie. Do not repeat sign-in tests or expose credentials in notes.
- Actual install, offline/cache isolation, update activation and reconnect recovery are still open. Current browser did not provide offline emulation or standalone mode; no local build/test ran. Keep Phase 5 open until those runtime checks are done.


## Capacitor Android package — 21 December 2026

- Package identity: `com.apexai.app`, display name `APEX AI`. The debug wrapper targets only `https://apex-ai-blue.vercel.app`; do not change the target to the other Vercel deployment without the owner's direction.
- Android tooling is generated in GitHub Actions using Capacitor 8 and Android API 36. Capacitor 9 requested API 37, unavailable from the runner SDK package feed; the successful build uses Capacitor 8.
- Workflow run 50767466006 succeeded on commit `ec7de337ecd9e619e58cd1cfa032a72a8eb53338`. The APK is an internet-dependent, hosted-content debug package, not a release-signed store app. Device installation and WebView runtime/auth behavior remain untested.
- The PWA runtime gaps were accepted for packaging: install, actual offline/cache isolation, service-worker update activation, and reconnect recovery were not checked.


## Android icon and reminder implementation — 21 December 2026

- Launcher icon comes from the existing frontend `apex_work/client/public/icons/apex-512.png`; the APK workflow copies it to Android resources and updates the generated manifest icon.
- Reminder UI lives in `client/src/features/profile/ReminderSettings.jsx`. It uses `@capacitor/local-notifications`, permission checks, non-exact alarms, device-local preference storage, daily local-clock reminders for study and assessment, and one-shot session alerts 15 minutes before the selected usual study time on planned activity dates.
- Study plan activities have a date but no start-time field. The UI makes this explicit and lets the student set a usual session time. Saving the reminder form refreshes alerts from the current saved plans. Save again after plan edits to update session alerts.
- Capacitor core and Local Notifications are declared in `client/package.json` with a regenerated `package-lock.json`; Android and both Vercel configuration paths use `npm ci`. Capacitor sync is guarded by a grep check for the generated native plugin project.
- Earlier APKs reported “plugin is not implemented on android” because temporary `--no-save` installation kept the plugin out of Capacitor discovery. The final clean build includes the native Gradle module.
- Build run 50875169070 succeeded on commit `0dea689401c06b05cdb6aae43ed1dc4ff9c02093`; artifact was extracted and saved as `apex-ai-android-reminders.apk`. Device permission/delivery behavior remains unverified.

- Final replacement APK is run 50879137893 / commit `5d35dcc0aa59eee50ff97e1e10bdf51b4e343496`, SHA-256 `5a521ca6481a9bc6e4cf86beea71b811af46d623962ebd3703743409c40fc774`, 5,420,635 bytes. Library file `apex-ai-android-reminders.apk` updated to version 1. Physical-device notification delivery remains to be checked.


## Android beta release and download verification

- Public release: `Iyio-dev/Apex_ai` tag `v1.0.0`; APK asset is `APEX-AI-Android-debug.apk`. The landing page links to GitHub's latest-release download endpoint.
- CI validates archive integrity, APK v2 signature, and package `com.apexai.app`. Public download GET succeeded and `cmp` confirmed exact match with the release asset. SHA-256 is `d252e498649496fd2ee2e95b4d57ea13779bdd135f7f3c8bd8bde5286fdcee98`.
- The owner reports Android install/runtime checks passed. Label this build as debug-signed beta: internet required, not Play Store ready, and future debug-key changes can prevent in-place upgrades.
- The website uses `/releases/latest/download/APEX-AI-Android-debug.apk`. The live browser download matched v1.0.0 by SHA-256. Recheck this redirect and the displayed version when publishing another release. The owner reported device checks before the release rebuild. Physical testing of the exact published binary remains unconfirmed.

## Dashboard Android download and colors

PR #12 uses the shared AndroidDownload component and dashboard CSS in workspace.css. Vercel requires a production rebuild of preview dpl_zznhKiSDrepXXqqnBGB9uHhHzmSJ. The free deployment quota blocked the build. Check production before retrying to avoid replacing newer changes.

Production retry succeeded on 22 December 2026. Vercel deployment `dpl_FXYpzNSehzbk2rxVH3GxS9KPtbGo` from `1d74deb` reached Ready on apex-ai-blue.vercel.app. The live JS and CSS match the mobile preview asset names and contain the dashboard download link and both themes. `/ready` returned 200 with the database connected. Mobile previews used sample data. No signed-in production session was exercised.

## Interface copy and response privacy

Keep planning diagnostics out of the student response. API and browser requests use no-store. Public 5xx responses omit internal service messages and codes. Validation details use an approved set of fields. Both Vercel configs restrict framing, plugins, referrers and unused device permissions.

## Public student guide

The guide uses native section links and supports direct links after session restoration. Keep profile limits in sync through lib/subjectPolicy and review navigation labels when student flows change.

## Bank compatibility — Phase 2

Preserve the missing-status distinction for legacy questions. Never bulk approve them. Keep status filtering in any rollback. Admin imports and reviews require transactions. Use the topic template, not the training JSONL export. Metadata references an existing subtopic ID and exact objective text. Recheck changed curricula before assembling tests. No unresolved student references were changed. Keep mapping files and student data outside the repository.

## Pilot review — 23 December 2026

Use Content admin → Import & review → Pending. Do not import the three pilot files again. The main service filters pending questions. A separate older Render service, Apex_ai, has no status filter in its deployed source. Check database isolation or update that service before relying on review coverage across all endpoints. The custom domain check failed with an HTTP/2 error. The Vercel production alias passed.

## Phase 2B deployment verification — 23 December 2026

Both Render services now run 2f63498. The secondary service remains manually deployed. Check its commit before future question visibility changes. Use https://apex-ai-blue.vercel.app/ for web, PWA and Android checks. The shorter apex-ai-blue.app has no configured Vercel alias. Vercel marks apexai.app and www.apexai.app as misconfigured and their external DNS points elsewhere. Verify ownership before changing DNS.

## Phase 3 rollout

HYBRID_QUESTION_GENERATOR must stay off until there is reviewed inventory. The selector reads existing history and writes only new hybridsets when explicitly enabled and requested. The question library's legacy visibility rule is intentionally broader. Keep the same request UUID on retries. Retakes use a new UUID. See the generator guide before wiring Phase 4. Keep existing daily, plan and revision endpoints independent until their scheduled integration.

## Phase 4 release notes

The student flow requires both HYBRID_QUESTION_GENERATOR and TOPIC_DIAGNOSTICS. The HybridSet snapshot now optionally contains the private attempt. No migration is needed. Check approved inventory first. Autosave recovers the last successful server write. Test installed PWA and Android clients separately before activation.

Phase 5 rebuilds on read. Historical answers without current version provenance count toward observed practice only. Confidence bands are provisional. Five independent questions start a preliminary estimate. Strong confidence requires multiple days, five recent questions within 30 days, objective breadth and three comparable delayed responses at least three days later. Original scores remain in the source attempts. Existing data cannot establish unrecorded assistance. Phase 6 should use the shared endpoint and keep self-ratings separate.

Phase 6 uses actual minutes on eligible sessions scheduled over seven calendar days. Review due uses a provisional 3-day interval or 14 days for demonstrated topics until Phase 10. The evidence endpoint controls all three screens.

Phase 7 defaults off and requires HYBRID_QUESTION_GENERATOR and SHARED_LEARNING_EVIDENCE. Drafts retain their generation mode. Strict coverage can block a batch if skills, question types or focuses lack approved matches. Shortages never trigger live generation in bank mode. Existing attempts remain the sole grading records. Changed or withdrawn versions are blocked for pending tests and excluded from independent evidence.

Phase 8 uses SHARED_LEARNING_EVIDENCE. Topic help is one turn at a time, with no stored chat history. A session check requests up to three fresh diagnostic items and preserves an active attempt. Comparable checks require at least three matched subtopic, objective, Bloom and difficulty pairs separated by three days. No claim of session causation.

Phase 10 supersedes the provisional Phase 6 due intervals. Successful on-time checks fall on days 2, 7, 14 and 30, then every 30 days. Below 60% resets to a one-day retry. Due scores of 60–79% step back. Early successes cannot advance the schedule. Application questions are preferred when available. Comparable retention evidence still requires three days.
Android queues up to 30 distinct dates locally at the preferred time and skips clashes. Schedules refresh on sign-in, app focus, profile changes and submissions. No remote push. Android needs a new build for these changes.


Keep the same validator on retry. APEX_PROVIDER_CHECK=cloudflare isolates the synthetic startup check from other providers.


APEX_PROVIDER_CHECK=openai selects only OpenAI for the startup probe. Disable it after verification.


Student practice reads approved scoped inventory regardless of the hybrid assessment flag. Separate diagnostic generation retains its gates. Question requests have a 25 second provider budget. Credit exhaustion triggers a longer cooldown.

Session chat uses the topicHelp router with server-scoped plan activities. The tab retains 12 turns per activity and sends three. Unknown overview responses count as missing information.

Dashboard and Progress use the shared ProgressCards component. The statistics response includes the normalized profile programme so legacy mode can gate lecturer coverage. The AI overview prompt retains its previous statistics shape. Daily assessment history opens its own tab directly.

Dashboard and Progress share the same metric removal. Session durations and progress statistics still use existing records and API contracts. Math formatting is applied at display time. New AI prompts use delimited LaTeX with JSON escaping. Plain text and malformed formulas remain readable, and KaTeX loads only when a formula is detected.

The Physics review is a targeted guard for common peak-motion mistakes, not a general fact checker. The renderer preserves aligned rows and optional row spacing.

The first production run rendered 11 new and 14 replayed expressions, but the generic correction repeated on a numerical follow-up. The follow-up patch preserves values and excludes vertical component statements.

Production gave the correct 6 m/s and 5.1 m results. Mixed delimiters around substituted units required another renderer regression case.

Form feeds from underescaped fraction commands must be repaired before trimming. Normal prose is unchanged.

## University preparation, 27 December 2026

General JUPEB uses general_jupeb for profiles, plans and attempts. Bare legacy JUPEB and missing historical programme values retain their OAU meaning. Both JUPEB tracks use the existing syllabus, topic ratings and approved question bank. Staff manage the shared content once. Only OAU students receive lecturer flags and predictions. Switching tracks keeps the existing daily assessment limit.

Android beta v1.0.1 uses version code 2. CI checks the package, signing, version, hosted URL and notifications plugin before publication, then compares the versioned and latest downloads.

### AI-first assessments

Assessment generation uses the existing question provider order and time budget. Bank fallback excludes questions already accepted into the set and preserves programme scope, approval checks and coverage metadata. A coverage attempt can become ready with fewer questions when providers fail and bank coverage is limited. Diagnostic tests and explicit bank selection keep their existing routing.

## Growth metrics — 29 December 2026

The read-only report uses submittedAt across both assessment sources. Current profile validity is a proxy because edits replace old values. Use the Lagos day boundaries and cohort suppression in analytics-growth.md. Local Learning Data integration tests require a replica set for the existing editorial transactions. Session tracking and acquisition remain Phase 2.

## Founder dashboard review

Read-only first increment. Never infer login hours from session restoration or completion dates from saved plan dates. See founder-dashboard.md for the event catalogue. Keep private production figures out of this repository.

## Phase 2B

Use founder-dashboard.md for coverage, measurement limitations and verification. Explicit sign-ins exclude restoration. Raw events expire after 90 days. Suppress login hours below five distinct students. The report covers voluntary activity only. Phase 2C covers assessment, learning session and AI events.

## Phase 2C

A separate learningSince choice avoids expanding the meaning of existing sign-in consent. See founder-dashboard.md for definitions. Learning events contain only action metadata. Comparisons across reports must account for voluntary participation. Use a local MongoDB replica set for the integration checks and review Android reminder actions on device before distributing a new APK.

## Phase 2D decisions

The new ordered funnel uses 168 hours from registration. Growth's older activation estimate uses Lagos calendar days 0–6. They have different populations and should stay labelled separately. Profile creation is an estimate for older accounts. No backfill. See founder-dashboard.md for cohort and event rules.

## Phase 2E decisions

The outcomes report reuses the shared evidence loader and current bank checks. It stores a separate opt-in timestamp only. No baseline or raw answer copies are persisted. Five matched students are required for scores. See founder-dashboard.md for selection limits and scaling.

### Visual analytics decisions

Phase 2F recommendations are on hold. This branch starts from main after PR #45. Keep optional activity aggregated. The separate no-store roster uses only account names and saved assessment counts on request. Login and growth queries share the exact cutoff. The roster includes today, while the week-over-week charts exclude today.

### Visit and login counting decisions

Anonymous totals use a separate traffictotals collection in the existing database. Successful authentication increments one role counter before returning. Account-linked event sharing stays opt-in. Page loads are client signals with no credentials, referrer or visitor code. They include reloads and cannot measure unique visitors. No backfill. See founder-dashboard.md.

### Weekly reporting decisions

The analytics-only Phase 2F branch is based on merged PR #48. Leave the earlier recommendation PR #46 on hold. Reuse the existing growth query, including the earliest saved submission from older grouped records. Traffic comparisons exclude both today and the partial launch day. No new tracking or database changes.

### AI call accounting

One router call can produce multiple provider attempts. Keep the final outcome in a separate 90-day collection with feature, outcome, attempt count, duration and time. Never infer historical outcomes from old attempts. Account activity sharing remains optional. See founder-dashboard.md.

### Profile-only activity sharing

Signup no longer sends campaign, platform or sharing fields. Older clients can submit their previous valid payload without enabling sharing. Older signup sources remain labelled in admin reports. Prior account choices and public landing-page preferences are unchanged.

### Growth reporting
The admin student-activity endpoint replaces the ranking with aggregate counts. The empty students array supports older clients. The rolling windows include today in Lagos and compare against previous complete calendar periods. Missing login history suppresses comparisons. No new tracking or changes to optional sharing.

### Separate traffic and assessment totals
Use the anonymous loads counter alongside distinct saved submission accounts. Do not treat page opens as unique visitors or add login totals to traffic. Show partial traffic totals without percentage comparisons before full coverage.

## Study reminder state

GET /academic/reminders checks the signed-in student's programme and whether a daily record exists for the application date. Existing legacy profiles use the usual programme mapping. A daily record is created when questions are opened, so no new tracking, question generation or submission is needed for the check. A previous selection's record still reserves that day. The client refreshes after save, daily load, app resume, reconnect and day change. Deploy the API alongside the client.

## Professional study interface

No XP, streaks or new API fields. The dashboard response has no question topics before opening practice. Link through the syllabus for topic selection. Preserve daily GET reminder behavior and one atomic ordered POST. Styles are scoped to the dashboard and assessment routes.
