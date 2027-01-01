# Where we stopped

- Apex AI is based on `main` at `dc5525f` with local programme compatibility changes in `apex_work/`.
- The profile now selects OAU JUPEB or JAMB / WAEC. Programme and subjects determine syllabus topics, plans, daily assessments, practice, progress, question bank, and AI context. Plans and progress are retained when switching tracks. Completed assessment history remains available.
- Verification passed for 129 unit tests, 12 local MongoDB integration tests, the frontend production build, the original syllabus archive dry run, and repeated synthetic imports without topic-ID collisions.
- The nine-subject [shared syllabus archive](../apex_work/data/jamb-waec-syllabus.json) was imported into isolated local MongoDB and verified through the student catalogue, preview, profile and syllabus endpoints. The existing OAU archive remained separate. Re-import preserved topic IDs.
- The [source notes](../apex_work/docs/JAMB_WAEC_SYLLABUS_SOURCES.md) record official JAMB PDFs and third-party detailed WAEC references. Current first-party WASSCE syllabuses and a configured live MongoDB target remain outstanding. No hosted database was changed.
- The administrator-only JAMB / WAEC JSON upload is implemented for the Render Free rollout. 129 unit tests, 13 integration tests and the frontend build passed. The production import still requires deployment and an administrator selecting the reviewed archive.

- Student planning update verified with 135 unit tests, 14 isolated MongoDB integration tests, server syntax checks and the client production build. Live provider and deployed UI verification remain open.

- Guided study checks passed locally with 136 unit tests, 14 MongoDB integration tests and a production build. A simulated provider exercised all four advice categories and seven questions in three batches.

- Retested overview response normalization and the legacy array shape after the production retry failures.

- Adaptive interviews passed 141 unit tests and the client production build. Source inspection confirmed existing context loads and final generation endpoints only.

## Interface checks
Client build and 141 tests passed. Local Chromium with fixture responses covered 320–1280px layouts, light and dark themes, saved and empty plans, setup toggling, overview selection and progress, and December/January branding. Live student records and provider generation were outside this UI check.

- Extended shared APEX branding into loading screens and updated the HTML title, public description, README, API package description and engineering audience for JUPEB, JAMB and WAEC students. No application or database behavior changed.


## Public landing and search visibility

- Reworked the public APEX landing page with clearer explanations of OAU JUPEB and shared JAMB / WAEC study tracks, profile setup, assessments and practice, study plans, progress, and AI academic guidance. Added a descriptive walkthrough, FAQs, student-facing calls to action, and footer navigation. The preview is explicitly identified as illustrative, not live student data.
- Added a canonical homepage, clearer title and description, Open Graph/Twitter share metadata, Organization and WebSite JSON-LD, an SVG favicon, robots.txt, and a homepage sitemap.
- Personal and APEX social links remain deferred as requested by the owner.
- Source review completed through GitHub. A local clone/build was unavailable because the GitHub HTTPS connection failed certificate validation. Both Vercel checks (client and apex-ai) succeeded on the PR and merged commit; no separate automated test workflow ran.

## APEX PWA — Phase 1 baseline

- Source inspection completed on 21 December 2026. The client is React 19 / React Router 7 / Vite 6; the inspected client entry, package and public paths show no PWA plugin, manifest, or service-worker registration. Search indexing was unavailable, so this finding is limited to inspected paths.
- Auth uses a seven-day HttpOnly `apex_session` JWT cookie, Secure in production, SameSite=Lax; client fetch includes credentials and startup checks `/auth/me`. Theme preference uses localStorage; auth token is not written there in the inspected flow.
- Both `apex_work/vercel.json` and `apex_work/client/vercel.json` now proxy API/health/readiness routes to the live Render `Apex` service at `apex-k15z.onrender.com`. Their JSON parses and route targets match. The nested client config uses `npm ci`; active Vercel Root Directory and live host behavior remain unverified.
- Source-based decisions: keep same-origin deployment and cookie auth; offer cached public shell/static assets only while offline; do not cache private API traffic or queue student writes.
- No build, tests, live deployment checks, or device installation were run in this documentation-only phase. No product behavior or source code changed.


## Vercel config alignment follow-up

- Aligned the API, health and readiness proxy destinations in both Vercel config files to the connected live Render `Apex` service at `https://apex-k15z.onrender.com`.
- Changed the nested client config from `npm install` to `npm ci`, using the existing client lockfile.
- Updated the README to explain the root-directory-specific config paths and keep both pointed at the same API.
- Parsed both files as JSON and confirmed all three proxy destinations match. No deploy or live Vercel dashboard check was performed; no production settings were changed.


## Connected Vercel and Render check

- Vercel has two production projects linked to the repo: `apex-ai` (including `apex-ai-blue.vercel.app`) and `client` (including `apexai.app` and `www.apexai.app`). Their latest production builds are Ready from the config-alignment commit; build logs show `npm ci` and `vite build`.
- Render's live `Apex` service is `apex-k15z.onrender.com`; its latest backend deployment is from 20 December and auto-deploy is enabled. A separate `Apex_ai` service (`apex-ai-d7sd.onrender.com`) is an older live release with auto-deploy disabled. The frontend configs now target `Apex`.
- Vercel project metadata did not expose Root Directory. Build commands match the nested client config, but the exact dashboard setting remains unconfirmed.
- After correcting both Vercel configs to `apex-k15z.onrender.com`, both latest Vercel production deployments reached Ready. A follow-up `/ready` request through `apex-ai-blue.vercel.app` returned 200 with `database: connected`. The `apexai.app` domain itself was not independently checked because its request received a Cloudflare challenge.

## APEX PWA — Phase 2 identity and installability

- Added `client/public/manifest.webmanifest` with stable per-origin ID, standalone display, root start URL/scope, colors, and APEX branding.
- Added 192px and 512px PNG icons plus a 512px maskable icon based on the existing logo. Linked the manifest from `client/index.html`, kept the SVG favicon, and added the PNG Apple touch icon and standalone metadata.
- Both latest Vercel production builds from the implementation commit reached Ready. On `apex-ai-blue.vercel.app` and the latest client deployment URL, the manifest returned 200 with `application/manifest+json`; PNG icon requests returned 200 with `image/png`.
- No local tests or build were run. Android/iOS install prompts and icon rendering have not been manually verified. No service worker, offline cache, or offline UI was added. Continue with Phase 3.


## APEX PWA — Phase 3 service worker and safe offline behavior

- Added a production-only service worker and registration helper. It caches the public root shell, build assets linked from the shell, and explicit public manifest/icon files. API, health, readiness, cross-origin, and non-GET requests are excluded from cache handling.
- Offline navigation falls back to the cached root app shell. The app shows connectivity status and explains that sign-in and student data require a network. Updates remain waiting until the user chooses Reload.
- Both Vercel production deployments for commit `253e2be1b3c60408ab7dfc132a7e2b39aca66800` are Ready; both deployment-specific service-worker URLs returned HTTP 200.
- No local build/tests or browser/device offline, logout/account-switch, or update checks were run. Production serving is verified; runtime offline guarantees remain open for Phase 5.


## APEX PWA — Phase 4 initial mobile review (apex-ai-blue only)

- The owner narrowed the target to `apex-ai-blue.vercel.app`; no other Vercel deployment or custom domain was inspected.
- Live `/ready` reported the database connected. The unsigned root initially displayed the session-restoration loader while `/api/v1/auth/me` returned 401; the page later cleared and rendered the public landing page. A direct auth endpoint read returned expected JSON requiring authentication. Cause of the observed delay is unknown.
- The login and registration routes rendered in the same live session. Source review found responsive landing/auth layouts and a mobile workspace quick-navigation bar with a collapsible More menu. No narrow viewport or installed-device check was available, so these layouts and authenticated student flows remain unverified.
- No code change was made. Phase 4 remains in progress for narrow-screen/standalone checks. Continue using only the requested alias.


## APEX PWA — Phases 4–5 focused checks (apex-ai-blue only)

- Kept all checks on `apex-ai-blue.vercel.app`. Its root, manifest, service worker, and three PNG icons returned HTTP 200; `/ready` returned 200 with database connected. Vercel's latest deployment for the docs commit is Ready; the source PWA commit was already production Ready.
- Brief mobile pass showed a compact workspace dashboard with bottom quick navigation and More. Login/registration rendered; no clear PWA-specific fix was required. No code changed.
- Secure browser sign-in succeeded. Refresh restored the signed-in session. Sign out returned to the public landing page, and opening `/plans` afterward redirected to login. The unsigned auth endpoint returned the expected 401 JSON. Source review confirms HttpOnly/Secure production cookie settings and token-version revocation on logout.
- Still open: real PWA installation, offline shell/cache behavior, account/session behavior offline, service-worker update activation, and reconnect recovery. The available browser did not expose offline or standalone mode. No local tests/build ran.
- Phase 5 remains open for those runtime checks. Do not move to Capacitor until they are verified or the owner explicitly accepts the remaining gap.


## APEX Android debug APK — 21 December 2026

- Added `apex_work/client/capacitor.config.json` for `com.apexai.app` / `APEX AI`, targeting only `https://apex-ai-blue.vercel.app` so requests and cookie auth stay on the existing web origin.
- Added `.github/workflows/android-debug-apk.yml`. GitHub Actions run 50767466006 completed successfully on commit `ec7de337ecd9e619e58cd1cfa032a72a8eb53338`; the workflow installed Node/Java/Android SDK, built the client, generated/synced the Android project, assembled the debug APK, and uploaded the artifact.
- Returned the extracted `app-debug.apk` (5,341,590 bytes) to the owner. This is an unsigned debug build; the WebView loads hosted content and requires internet. It is not a Play Store release.
- No Android device install or runtime WebView/authentication test was performed. PWA installation, offline caching, update activation, and reconnect behavior also remain unverified by the owner's direction to proceed without further checks.


## Android branding and study reminders — 21 December 2026

- Reused `client/public/icons/apex-512.png` for the generated Android launcher icon in the APK workflow.
- Added native local reminder controls in Academic Profile: daily study reminder, daily assessment reminder, and plan-session reminders 15 minutes before the user-configured usual session time. Reminder preferences and notification IDs are stored locally on the device; session activities have dates but no individual start times.
- Added Capacitor Local Notifications to the GitHub Actions build and Vercel install commands so the remote frontend can call the Android bridge. The latest Vercel project deployment reached Ready for commit `0dea689401c06b05cdb6aae43ed1dc4ff9c02093`.
- GitHub Actions run 50875169070 successfully built the web bundle, generated Android, applied the APEX icon, and assembled/uploaded the APK. APK: `apex-ai-android-reminders.apk` (5,375,341 bytes; SHA-256 `82b67ddbc24ffb520c8dbf0cfd7d004057f6cd8fee5f083f97a5726384348a52`).
- No device-side notification permission, delivery, reboot persistence, or plan-change refresh check was performed for this new build. Users should save reminders again after editing their study plan to refresh one-time session alerts.


## LocalNotifications plugin registration fix — 21 December 2026

- Root cause: `@capacitor/local-notifications` had been installed with `--no-save`, so Capacitor sync did not discover/register its Android plugin. The frontend import compiled, but native calls failed with “plugin is not implemented on android.”
- Declared `@capacitor/core` and `@capacitor/local-notifications` as client dependencies and added the complete npm lockfile. Restored reproducible `npm ci` installs in the Android workflow and both Vercel configs.
- The Android workflow now verifies that `capacitor-local-notifications` appears in generated Android Gradle plugin settings before building.
- Clean `npm ci`, Vite build, Capacitor sync, Android plugin compile, launcher-icon application, and debug APK build succeeded in run 50879137893 on commit `5d35dcc0aa59eee50ff97e1e10bdf51b4e343496`. Gradle logs show the `capacitor-local-notifications` module compiling. The fixed APK replaced the prior Library version.
- Remaining: install this fixed APK (uninstall the earlier debug build first if Android rejects the update because the debug signing key changed) and confirm the Android permission prompt and a delivered test reminder. No device runtime check was performed here.


## Android v1.0.0 release and public download — 22 December 2026

- Published GitHub Release [v1.0.0](https://github.com/Iyio-dev/Apex_ai/releases/tag/v1.0.0) with `APEX-AI-Android-debug.apk` (5,421,155 bytes) and a SHA-256 checksum asset.
- Android build run `50941391210` and release run `50941839673` succeeded. CI checked ZIP integrity, verified v2 signing, and confirmed application ID `com.apexai.app`. Asset SHA-256: `d252e498649496fd2ee2e95b4d57ea13779bdd135f7f3c8bd8bde5286fdcee98`.
- Added a Download Android App link and clear debug/internet beta note to the public landing page. Pull requests #9–#11 merged after Vercel client and apex-ai checks passed. Existing registration, login, and walkthrough labels were still present in the production page bundle.
- Follow-up Android run `50942786933` succeeded. Release check run `50943177285` fetched the public download URL, compared bytes against the published asset, and passed; downloaded SHA-256 matched the release asset.
- The owner reports Android installation and runtime checks passed. The APK remains debug-signed, requires internet to load hosted APEX, is not a Play Store release, and may require uninstall/reinstall for later builds signed with a different debug key.
- On the live APEX landing page, clicking Download Android App through GitHub’s latest redirect completed in Chrome. The downloaded file matched the v1.0.0 SHA-256 above. The walkthrough advanced to step 2, and registration and login opened. No forms were submitted or authenticated workflows exercised.

## Dashboard Android download and colors

Merged PR #12 at 251498c. Both Vercel previews passed. The apex-ai preview bundle includes the download and theme styles with the same API base as production. Signed-in visual checks are outstanding. Vercel blocked production with api-deployments-free-per-day (402).

Production retry succeeded on 22 December 2026. Vercel deployment `dpl_FXYpzNSehzbk2rxVH3GxS9KPtbGo` from `1d74deb` reached Ready on apex-ai-blue.vercel.app. The live JS and CSS match the mobile preview asset names and contain the dashboard download link and both themes. `/ready` returned 200 with the database connected. Mobile previews used sample data. No signed-in production session was exercised.

## Interface copy and response privacy

PR #13 revises authored copy across the student and admin screens, limits raw error details and applies browser and API privacy controls. Both initial Vercel previews passed. Review did not include signed-in regression testing, a penetration test or a dependency audit. Check hosted deployment status separately.

## Public student guide

Expanded the four-step introduction into a public guide. Added links from the header, introduction, FAQ and footer. The guide includes concrete examples, mobile navigation and Android limitations. Registration and study routes remain intact.

## Phase 2 — 22 December 2026

Implemented bank fields, approval and archive rules, imports, review UI, family counts and Learning Data integration on a separate branch. Verified 145 unit tests, 21 integration tests on a local MongoDB replica set, syntax checks and the client production build. A Chromium test used the local API and synthetic admin data to upload, preview, import and approve, then checked the queue at 360 and 1280 CSS pixels. Real AI calls, production rollout, student reconciliation and Phase 2B seeding were excluded.

## Production pilot — 23 December 2026

PR #15 merged at 2f63498. Render reported live and both Vercel production builds reached Ready. The Vercel alias returned connected readiness and the admin coverage endpoint rejected unauthenticated access. Inserted 150 pending records directly through Atlas after schema validation. All 150 matched on readback. Fingerprints matched for 61 unresolved progress documents, 25 daily and 105 practice questions, 31 plans and 18 legacy questions. No authenticated production UI test or academic approval was performed.

## Phase 2B follow-up — 23 December 2026

Deployed main to the secondary Render service. Render reported live and its readiness endpoint reported a connected database. Verified the canonical Vercel landing page and database readiness. The bank still contains 150 pending and 18 legacy entries. No approval or student edits were made. External DNS remains separate.

## Phase 3 — 23 December 2026

Implemented the disabled-by-default hybrid API. Passed 154 unit tests, 22 isolated integration tests and syntax checks. In a disposable database, imported copies of the 150 pilot questions, verified pending exclusion and simulated approval locally. Each topic yielded five complete ten-question diagnostics without reuse and reported exhaustion on the sixth. No production approvals or student writes. Academic review and Phase 4 remain open.

## Phase 4 — 23 December 2026

Built optional syllabus tests on Phase 3. Verified 154 unit tests, 23 local integration tests, syntax checks and client build. Chromium at 360 and 1280 pixels exercised a synthetic student flow with save, reload, resume, 5/6 marking, history, a two-question retake and exhaustion. Production data and flags remain unchanged. Next is Phase 5 evidence design and implementation.

Phase 5 evidence API implemented behind a disabled flag. No testing, production queries, migrations or data edits. Owner handles review. Next is Phase 6, skipping 5B.

Phase 6 code added across syllabus, dashboard and progress. Tests and review deferred to the owner. No data operations or environment changes.

Phase 7 code added. Owner handles testing and review, especially limited inventory, resumed batches and programme changes. No live data access or flag changes. Next is Phase 8.

Phase 8 implemented. Owner handles review and runtime checks. No database access or activation. Phase 10 next.

Phase 10 code added. Owner handles device testing and review. No data, flag or deployment settings changed. Phases 5B, 9 and 11 remain deferred.


Cloudflare topic help update passed 35 router tests. Check Render logs for the separate live result.


OpenAI probe isolated from the other providers. Live results are in Render logs.


Availability changes passed the isolated MongoDB suite, routing simulations and client build. Live coverage still depends on approved inventory.

Implemented activity chat and explicit unknown answers. Client build and 169 Node tests passed with mocked chat transport. Live provider and browser checks remain open.

### Student dashboard and progress card redesign

Implemented the dashboard and Progress redesign in the repository workspace. Existing learning statistics and curriculum-scope tests passed. The client production build passed. No production deployment was performed.

### Progress cards and equation rendering

Removed the shared logged-study-time card and added KaTeX to generated guidance and question views. Verified the client build, API tests, and rendered HTML and MathML for representative equations. Live provider output and mobile browser layout remain unverified.

Physics chat and math follow-up implemented. Passed 172 server tests, two client tests and the release build. Mobile Chromium replay of prior live responses rendered 14 formulas with no visible raw commands. Verify new provider turns after release.

Follow-up release: corrected numerical peak-speed answers. 173 server tests passed, including signed values. No schema or client change.

Added coverage for partially escaped unit substitutions and plain parenthetical equations. Client tests and production build passed.

Added tests for JSON-decoded fraction commands, theta and multiplication. Client suite and build pass.

## University preparation, 27 December 2026

Updated public copy, programme selection, student syllabus views, planning, assessment and AI context. Verified 175 server tests, three client tests and the client release build locally. New tests cover programme switching, topic visibility, question eligibility and the Progress card. Live MongoDB, provider responses and deployment remain unverified.

Android beta refresh prepared for release v1.0.1. Client tests and build passed. Check the main branch build and publication runs for verification. No device test performed.

### AI-first assessments

Updated daily, activity, full-plan and past-topic assessment generation. Verified with the 175-unit-test suite and isolated MongoDB integration checks using simulated AI responses. The production provider configuration and rollout were outside the verification.

## Growth metrics — 29 December 2026

Phase 1 completed for review on PR #40. Verified 179 server tests, 3 client tests, 8 Learning Data integration checks on an isolated MongoDB 7 replica set, and the production client build. Local Chromium checked the Growth view with 5,000 synthetic practice submissions, refresh, return to Overview and layout widths of 360 and 1280 pixels. Production data and deployment remain untouched.

## Growth simplification

Reviewed public startup examples and aggregate APEX records. Verified 180 server tests, 3 client tests, 8 integration checks, production build and local 360 and 1280 pixel Chromium checks. No tracking added. Next steps are comprehension testing and the login instrumentation design in founder-dashboard.md.

## Phase 2B review

PR #41 reached production on Render and both Vercel projects. Confirmed the served Growth bundle, connected database and signed-out rejection. The next branch adds optional visit analytics. Passed 180 server and 3 client tests, 13 isolated integration checks, the production client build and local Chromium checks at 360 and 1280 pixels. Browser fixtures used synthetic roles. No production events were written by the tests. Phase 2B remains undeployed.

## Phase 2C review

PR #42 reached production on both Vercel projects and Render. Verified the production Visits & logins bundle, database readiness and unauthenticated rejection. Phase 2C remains on a review branch. Passed 182 backend tests, 3 client tests, 36 checks in six local MongoDB integration suites and the production build. In local Chromium, a synthetic student enabled sharing, started, paused, resumed and completed a session, submitted a daily assessment and disabled sharing. The admin report counted each completion once and cleared after withdrawal. Checked 360 and 1280 pixel widths. No Android device test or live AI requests.

## Phase 2D

PR #43 is live on Render and both Vercel projects. Verified production Study activity assets, database readiness and rejection of signed-out access. Phase 2D passed 185 backend tests, 3 client tests, 37 local MongoDB integration checks and the production build. Local Chromium checked the report controls and layout at 360 and 1280 pixels. The new review branch has not been deployed.

## Phase 2E

Built on the Phase 2D branch. Passed 188 server tests, 3 client tests, 37 integration checks against isolated MongoDB and the production client build. Local Chromium verified opening and refreshing the empty report and widths of 360 and 1280 pixels. Integration fixtures tested the populated API, opt-in and withdrawal, score suppression and revoking a previously approved question. No production measurements or deployment.

### 2026-12-29 — visual analytics before Phase 2F

Reviewed the Growth, usage, study activity, retention and outcome flows. The old view buried today’s counts and separated logins. Tested the original and revised dashboards in Chromium against local MongoDB with 24 simulated students. Verified two signups, two shared logins, one submitter and two completions. A second scenario returned 10 of 15 students (66.7%, down 20.8 percentage points). Fixed narrow axis labels and desktop overflow. Verified 360 and 1280 px, switching graphs, revealing the ranking, refreshing and opening the other reports. Passed 190 server tests, 3 client tests, 37 isolated integration checks and the client build. No live student records used. Awaiting review on feature/visual-analytics. Leave PR #46 on hold.

### 2026-12-29 — visits and login accuracy

Verified the production alias and checked aggregate Atlas records read-only. Opt-in coverage explains why the event feed could be empty despite account activity. Traced authentication, browser consent, workspace and both admin views. Added isolated anonymous counters and a direct tab link on fix/accurate-visit-counts. No production writes. Passed 190 server tests, 3 client tests, 39 MongoDB integration checks and the production build. Local Chromium verified two public loads, no additional signed-in admin or tab counts, direct navigation and refresh at 360 and 1280 px. Deployment and production observation remain pending.

### 2026-12-29 — Phase 2F weekly charts

PR #48 is live. Checked the anonymous production counter read-only. Traced Growth, retention, saved attempts and traffic coverage. Added frequency and traffic charts on feature/weekly-student-trends without the recommendation branch. Passed 191 server tests, 3 client tests, 39 local MongoDB integration checks and production build. Chromium at 360 and 1280 px checked six synthetic accounts, chart selection, return groups, 77 to 28 student logins, refresh and partial launch history. Awaiting review.

### 2026-12-30 — Phase 3A

Traced AI routing, provider attempts, admin filters and optional signup activity. Tested fallback, same-provider repair, partial batches, unavailable providers, admin access, missing token coverage and legacy logs. Passed 194 server tests, 3 client tests, 40 isolated integration checks and the client build. Chromium verified a synthetic 50% completion rate, provider filter, refresh and navigation at 360 and 1280 px. Account consent and production are unchanged. Awaiting review on feature/ai-reliability.

### 2026-12-30 — registration privacy

Phase 3A is live. On fix/profile-only-activity-sharing, removed the registration checkbox, kept profile controls, updated the privacy notice and marked historical attribution. Verified real local registration, request fields, mobile and desktop widths, profile opt-in and erasure across reloads. Valid legacy payloads cannot enable sharing. Passed 194 server, 3 client and 40 MongoDB checks plus the production build. Awaiting review. Older installed Android builds may still show the old checkbox until updated.

### Simplified student growth
Replaced the growth dashboard and removed names from the reporting API and signup explanation. Verified 196 server tests, four client tests and production build. MongoDB integration assertions updated but not run locally. Live figures unverified. Based on PR #51, independent of pending system health work.

### Traffic and participation follow-up
Added Page opens and renamed Active students to Students who submitted in the growth dashboard. Checked existing aggregate traffic and submission data. Passed 196 server tests, 4 client tests and production build.

## Profile onboarding and daily indicators

Implemented registration routing, linked profile errors, dashboard setup guidance and cross-device daily status. Verified 197 server tests, four client tests and the production build. Local Chromium with mocked responses covered registration, returning login, missing-profile navigation, save, history, daily opening and simulated Lagos midnight at mobile and desktop widths. Live database and production rollout remain unverified.

## Professional study interface

Dashboard, daily assessment and results implemented on design/professional-study-flow. Client build and four tests passed. Chromium with mocked APIs at 360, 390 and 1366px verified profile setup link, answer navigation, submission payload, mistake review and archived score-only records. Live database, Android and production untested.
