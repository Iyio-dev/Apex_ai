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
- Both `apex_work/vercel.json` and `apex_work/client/vercel.json` now proxy API/health/readiness routes to `apex-api-anjola.onrender.com`. Their JSON parses and route targets match. The nested client config uses `npm ci`; active Vercel Root Directory and live host behavior remain unverified.
- Source-based decisions: keep same-origin deployment and cookie auth; offer cached public shell/static assets only while offline; do not cache private API traffic or queue student writes.
- No build, tests, live deployment checks, or device installation were run in this documentation-only phase. No product behavior or source code changed.


## Vercel config alignment follow-up

- Aligned the API, health and readiness proxy destinations in both Vercel config files to `https://apex-api-anjola.onrender.com`.
- Changed the nested client config from `npm install` to `npm ci`, using the existing client lockfile.
- Updated the README to explain the root-directory-specific config paths and keep both pointed at the same API.
- Parsed both files as JSON and confirmed all three proxy destinations match. No deploy or live Vercel dashboard check was performed; no production settings were changed.
