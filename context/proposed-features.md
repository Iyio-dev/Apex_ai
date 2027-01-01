# Proposed features

## Profile-driven OAU JUPEB and JAMB / WAEC support

**Status** — Application changes implemented and verified locally. Nine-subject study outline imported and verified locally. Live activation awaits first-party confirmation of detailed WAEC coverage and access to the deployment database.

### Requested scope

- Redesign the academic profile to offer two tracks, **OAU JUPEB** and **JAMB / WAEC**. Save the selected track and subjects to the student's academic profile.
- Use a single shared syllabus collection of subject records for the JAMB / WAEC track. Keep the existing OAU JUPEB syllabus available to that track.
- Use the student's saved track and subjects to resolve eligible syllabus content across the app. Replace OAU-specific assumptions in shared student flows.
- Make it possible to add further tracks. Tertiary support is outside this phase because its syllabus is unavailable.

### Proposed design

- Use stable track identifiers such as `oau_jupeb` and `jamb_waec`. Resolve those identifiers to a curriculum and its rules on the server. Treat existing OAU JUPEB profiles and syllabus records as part of the existing track while preserving their topic IDs and student history.
- Store one syllabus record per curriculum and subject. Filter the profile's subject picker from subjects available in that curriculum. If a curriculum or subject lacks content, surface that state without serving another track's syllabus.
- Keep the OAU lecturer-coverage rule for OAU. Proposed JAMB / WAEC rule is to make all topics in the selected subjects' shared syllabus eligible. Keep students' self-rated understanding independent of eligibility.
- Use the resolved curriculum scope in syllabus preview and display, progress, study plans, question bank, daily assessment, practice, and AI academic guidance. Give each AI generator the intended exam context and selected syllabus topics.
- Preserve saved attempts, progress, and plans when a student changes tracks. Use the new track for future recommendations and show each completed attempt under its original track where known.
- Keep the JAMB / WAEC syllabus shared. If exam-specific practice is needed, add an exam target under that track and use it for question format without duplicating the syllabus.

### Compatibility review from the current code

| Flow | Current behavior and implementation requirement |
| --- | --- |
| Profile and syllabus fetching | Profile save, syllabus preview, syllabus detail, planning context, and statistics do not all pass through one resolver. Use the same server-side track and topic rules for the draft profile preview and the saved profile's live data. Query syllabus records by curriculum and subject, with explicit compatibility for existing JUPEB aliases and topic IDs. |
| Profile and syllabus UI | Both screens filter by `lectureCovered` again after fetching. Update both to use the server's eligible topics. Invalidate old track-dependent results after a profile save and keep stale preview responses from replacing the latest selection. |
| Daily assessment and dashboard | MongoDB allows one daily assessment per student and date. The generation lock, lookup, submission, history detail, and dashboard also use the date. A completed old-track result can be returned by the daily endpoint while the dashboard excludes it. An unfinished out-of-scope assessment can block generation until tomorrow. Choose a switch-day policy before altering any keys, routes, or UI. Keep completed reviews readable. |
| Plans, practice, progress, and question bank | These flows use topic IDs and scope checks, but plan candidate selection and statistics also apply lecturer coverage independently. Reuse the same eligible topic set throughout. Check draft resume, submission, and generation that finishes after a track switch. Keep existing completed records accessible under their original context. |
| AI guidance | The latest overview compares subject lists only, so matching subject names can bring back an old-track recommendation. Match the saved overview by track and subjects. Replace OAU-specific instructions in daily, practice, plans, overview, and analysis with validated exam context and syllabus topics. |
| Admin and Learning Data | Syllabus imports and editor defaults assume JUPEB in some paths. Verify curriculum-specific imports, topic identity, question curation and bank promotion, and reporting for subjects shared across curricula. |

Before release, verify an existing OAU profile, a new JAMB / WAEC profile, and a same-subject track switch with completed and unfinished work. Exercise each affected UI and API flow, including switching during generation. Confirm that completed results remain accessible and live outputs use the active curriculum. This review traces source code and does not establish runtime compatibility.

### Implementation and rollout

- The programme switch uses shared multiple-choice practice and the existing three-or-four-subject rule. An exam-specific JAMB or WAEC target can be considered separately.
- One daily assessment per student per date is retained. Switching academic selection after an assessment starts or is completed reserves the next daily assessment for tomorrow. Completed reviews stay accessible.
- All 129 unit tests and 12 MongoDB integration tests passed. The integration tests exercised the same-subject programme switch, old history, restored plans and progress, daily scoring, and overview matching. The frontend production build and repeated synthetic syllabus import passed.
- Import the approved shared syllabus to activate the JAMB / WAEC subject picker. The repository ships the JUPEB archive. A real AI provider and deployed environment were outside local verification.

- Loaded the shared nine-subject study outline from official JAMB IBASS PDFs and mirrored WASSCE materials into isolated local MongoDB. The catalogue, preview, profile save, syllabus read, repeat import and separation from the four OAU records passed. See [source notes](../apex_work/docs/JAMB_WAEC_SYLLABUS_SOURCES.md).

## Admin syllabus upload on Render Free

**Status** — Implemented and verified locally. Deploy before using the upload against the hosted database.

Add a JAMB / WAEC JSON upload under Content Admin for administrators. Reuse the existing archive validation and merge behavior, preserve topic and subtopic identities, and leave OAU records outside the upload scope. Use the deployed application's MongoDB connection.

The upload uses one MongoDB transaction. Integration checks verified admin access, unchanged OAU records, successful student subject selection, preserved topic/subtopic IDs, repeat imports, and rollback on a conflict.

## Student planning and overview reliability
Implemented and tested locally after the live Chemistry run. Cover dated slots and priorities, overview retries and complete routines, focused revision, question checks and unfinished session recovery.

## Guided study and practice
Implemented locally — clearer interview prompts and example buttons, distributed activity subtopics, revision sized by activity count, practical steps per insight and scenario grading.

- Live follow-up implemented — simplify provider output for practical steps and retain saved insight arrays.

## Adaptive interviews
Implemented — three editable suggestions, adaptive wording and follow-up questions to planning and overview using existing records without extra AI calls.

## Workspace polish and festive branding
Complete. Polished dashboard, plans and AI Overview on mobile and desktop. Added a December cap to the shared APEX mark. Follow-up complete: the shared mark now appears in loading screens. The app title, public description, README, API package description and engineering audience now cover JUPEB, JAMB and WAEC students.


## Customer-focused landing page and search visibility

**Status** — Public landing and search improvements implemented. Personal and APEX social profile URLs were deferred by the owner and remain open for a later update.

### Requested scope

- Rework the public landing page to clearly explain APEX to students and customers, including JUPEB, JAMB and WAEC audiences, what they can do, and how to get started.
- Improve search and sharing metadata, semantic page content, crawlable site identity, and navigation cues so search engines can understand APEX and students can reach important public information.
- Add verified personal and APEX social profiles to the site and organization identity once the owner supplies the public profile URLs. (Deferred by the owner for a later conversation.)

### Proposed design

- Preserve the current registration and sign-in paths, use student-focused copy and clear calls to action, and describe the existing syllabus, practice, study planning, progress, and AI guidance features without promising exam results.
- Keep the app’s actual programme scope explicit: OAU JUPEB and the shared JAMB / WAEC track. Avoid inventing standalone programme pages or feature behavior that the current app does not provide.
- Improve the HTML title, description, canonical and social preview metadata, brand identity markup, and crawler discovery files as supported by the current deployment.
- Structure the public landing content with clear headings, direct internal links, readable text, accessible controls, and a descriptive FAQ or feature explanation only where it reflects current behavior.
- Include social profile URLs only after they are provided and verified; do not publish guessed handles.

### Implementation and verification

- Expanded the public landing page with the current OAU JUPEB and shared JAMB / WAEC tracks, practical feature descriptions, an account walkthrough, and clear registration/login links.
- Updated the HTML title, description, canonical URL, Open Graph and Twitter metadata, Organization and WebSite structured data, favicon, robots.txt, and sitemap.xml.
- Social URLs were not added because the owner asked to discuss them later.
- Source files were inspected through the GitHub connector. The execution environment could not clone the repository because its GitHub HTTPS connection failed certificate validation. Both Vercel checks (client and apex-ai) passed for the PR and merged commit; no separate automated test workflow ran.
- Google chooses its snippet, sitelinks, and AI Overview. The page content and technical hints can improve clarity and discoverability but cannot guarantee a particular result.

### Compatibility review

- Trace the public route, account routes, landing interactions, metadata source and Vercel routing. Keep authentication and protected student routes unchanged.
- Check that crawlable public information does not expose private student data or claim that illustrative preview data is live.
- Verify the frontend production build and any available SEO or route checks. Google controls actual snippets, sitelinks, and AI Overview presentation; code changes can improve clarity and crawlability but cannot guarantee those display features.


### Repository-only Vercel config alignment

**Status** — Implemented in repository configuration and documented. Both config files use the connected live Render API target (`apex-k15z.onrender.com`). The active Vercel Root Directory and live deployment behavior remain unverified.

- Use `https://apex-k15z.onrender.com` for `/api/v1/*`, `/health`, and `/ready` in both `apex_work/vercel.json` and `apex_work/client/vercel.json`.
- Preserve each file's build/output paths relative to its own possible Vercel Root Directory. Use the client lockfile for deterministic install where the nested client config is active.
- Keep the README's documented expected setup consistent with the root config.
- Do not change Render services, Vercel dashboard settings, API code, or runtime environment variables. Live Vercel Root Directory and live API target remain unverified because dashboard access is unavailable here.
- Verification: both files parse as JSON, and all three proxy destinations (`/api/v1/*`, `/health`, `/ready`) match. The nested client config uses `npm ci` with its lockfile. No deployment or live Vercel dashboard check was performed.

## APEX PWA and Android app readiness

**Status** — Phases 1 and 2 are complete. Phase 3 service-worker code is implemented and served by both Vercel production projects; production builds are Ready. Runtime offline, account-switching, and update behavior still need browser/device verification. The six-phase scope and evidence are recorded below.

### Goal

Make the existing APEX student web app installable and dependable on Android as a Progressive Web App (PWA), while preparing a later Capacitor Android wrapper that reuses the same web application. Preserve the current student experience, account records, API behavior, and production web deployment.

### Existing context and facts

- APEX already has a public landing page, student registration and sign-in, session restoration, sign-out, protected student workspace, responsive mobile navigation, and light/dark/system themes.
- The student product includes profiles, syllabuses, study plans, assessments, practice, progress, and AI guidance. Most of these features depend on the existing API and network.
- Existing production and API hosting are already part of the web application. The PWA should use the existing HTTPS deployment and API origins; do not introduce a second backend or move the database.
- The project context does not establish whether a web app manifest, service worker, install prompt, or PWA-specific icons already exist. It also does not state how the current session token is stored. Verify these in the repository before choosing implementation details.
- Existing sign-in and session restoration should remain the source of truth. A service worker must not cache authenticated API responses, tokens, profile data, assessments, or other private student content by default.
- Installability and an app-like shell do not make server-backed study tasks available offline. Offline support must clearly distinguish cached public/static resources from actions that require a connection.

### Scope and user-facing behavior

- Add the metadata and assets needed for supported browsers to recognize APEX as an installable app, using the existing product name and branding.
- Give an installed app a useful launch route, standalone display where supported, correct status-bar/theme colors, and icons at the required sizes.
- Provide an app shell that loads reliably and a clear offline/connection state. Preserve sign-in requirements for protected pages.
- Cache only safe static application resources. Define update behavior so students do not remain on stale client code after a release.
- Keep all current student features and web navigation usable in ordinary browser tabs.
- Prepare a separate Android packaging phase with Capacitor only after the PWA works on the deployed HTTPS site and the native build requirements are confirmed.

### Six-phase implementation plan

#### Phase 1 — Repository and deployment baseline

- Read and follow the APEX project workflow and current four context files before every implementation session.
- Trace the actual client framework/build output, route fallback behavior, public asset pipeline, existing icons/brand assets, deployment rewrites, canonical site origin, and API origin.
- Trace sign-in, token/cookie storage, session restoration, logout, and API request behavior in their real callers. Decide which paths must never be cached and how protected deep links should behave on launch.
- Check for any existing manifest, service worker, browser install handling, Capacitor files, or PWA dependencies before adding duplicates.
- Record supported devices/browsers and a minimal offline promise: public shell/resources can load when cached; login, AI, database-backed reads/writes, and assessment submissions require connectivity unless a separate safe offline data design is approved.
- **Exit check:** a written source-backed baseline and implementation choices are recorded in this proposal or project notes. No implementation assumptions are carried forward without verification.

#### Phase 1 source inspection findings — 21 December 2026

**Inspected from GitHub source:** `apex_work/client/package.json`, `client/index.html`, `client/vite.config.js`, `client/src/main.jsx`, `client/src/App.jsx`, `client/src/api.js`, `client/src/context/AuthContext.jsx`, `client/src/context/ThemeContext.jsx`, the client public assets, `apex_work/vercel.json`, `client/vercel.json`, `apex_work/src/app.js`, auth routes/controller/middleware, origin security, `render.yaml`, `.env.example`, and the project README.

- **Frontend/build:** React 19, React Router 7 and Vite 6. The client has `dev`, `build`, and `preview` scripts. The entry point mounts the app and theme provider. No PWA plugin or service-worker code appeared in the inspected client package, entry point, or deployment config. The checked manifest and service-worker candidate paths were absent. A repository-wide indexed code search was unavailable, so this is a source-backed check of the configured paths, not proof that no other PWA file exists anywhere.
- **Authentication:** the browser calls `/auth/me` during startup and sends API requests with `credentials: "include"`. The API issues a seven-day JWT in an HttpOnly `apex_session` cookie, marked Secure in production and SameSite=Lax. Sign-out clears the cookie and increments the account token version. Production API origins are explicitly configured and must be HTTPS. The client does not store the auth token in localStorage in the inspected flow; the appearance preference is stored there under `apex-theme`.
- **PWA authentication implication:** the current same-origin Vercel API proxy and cookie flow are a good fit for an installed browser PWA if the deployed origin and cookie behavior remain the same. Do not change auth storage for the PWA. Capacitor WebView cookie persistence and the current origin-security checks remain unverified and must be tested separately in Phase 6.
- **Routing:** the client uses BrowserRouter; the root and unknown app routes resolve to the student shell or login based on the startup user check. The root Vercel config proxies `/api/v1/*`, `/health`, and `/ready` before rewriting other paths to `index.html`. Deep links rely on that fallback. A service worker should be scoped only to the frontend origin and must not intercept/cache API or health/readiness requests.
- **Deployment configuration:** `apex_work/vercel.json` builds `client/` and proxies to `apex-api-anjola.onrender.com`. A separate `client/vercel.json` initially pointed to `apex-k15z.onrender.com`; the repository configs are being aligned to the root config's API host while retaining commands relative to each possible Vercel Root Directory. Repository source alone does not prove which Root Directory is active in the live project.
- **Assets and mobile:** the public asset inspected is an SVG APEX favicon; the HTML references it as both favicon and Apple touch icon. The inspected public paths do not include a web manifest or raster/maskable app icon set. Existing responsive layout and theme support are present; no PWA-specific mobile UI was found in the inspected entry/auth files.
- **Network/offline behavior:** the shared API helper already surfaces a connection error and does not queue requests. Student plans, assessments, profiles, and AI features are API-backed. The safe first offline promise remains cached public shell/static assets with an explicit offline state; student data and writes require network access.
- **Runtime evidence:** no build, automated tests, browser/device install, live Vercel settings, response headers, or live API checks were performed in this documentation-only Phase 1. The configured route statements above come from source inspection. Live deployment state remains an explicit open check.

**Phase 1 decision:** keep the PWA on the current same-origin web deployment and retain the HttpOnly-cookie auth flow; use a static-shell-only offline promise. The two repository Vercel configs now agree on API/health/readiness proxy targets. Before rollout, verify which Vercel Root Directory is active and confirm that the production site and API use the expected HTTPS origin.

**Phase 2 status** — Implemented and production-served. The manifest, APEX icons, and HTML platform metadata are in place. Service worker registration, caching, offline UI, custom install UI, and native Capacitor files remain outside this phase.

#### Phase 2 — PWA identity and installability

- Add or correct the web app manifest, product name/short name, description, start URL, scope, display mode, orientation if justified, and app/theme colors.
- Prepare valid brand icons for standard, maskable, and Apple touch-icon use where the chosen browser support requires them. Reuse APEX visual assets and verify the resulting crops and contrast.
- Add document metadata and platform install guidance only where needed. Keep registration and sign-in paths intact, and make the standalone launch route resolve correctly after authentication.
- **Exit check:** the deployed HTTPS site has valid manifest/icon responses and browsers can install and launch the app to the intended APEX route.

#### Phase 2 implementation and verification

- Added `client/public/manifest.webmanifest` with stable per-origin identity `/`, APEX name and short name, description, root launch URL/scope, standalone display, and matching theme/background colors.
- Added PNG brand icons at 192×192 and 512×512 plus a 512×512 maskable variant. They use the existing APEX logo; the maskable artwork fills the square and keeps the mark in the safe center.
- Linked the manifest from `client/index.html`; retained the SVG favicon and changed the Apple touch icon to the generated PNG. Added Apple standalone/title/status-bar metadata.
- Both latest Vercel production projects rebuilt from the implementation commit and reached Ready. The manifest returned HTTP 200 with `application/manifest+json`; icon requests returned HTTP 200 with `image/png` on both `apex-ai-blue.vercel.app` and the latest `client` deployment URL.
- No local build or test suite was run. A user installation on Android/iOS was not performed, so browser install UI and device icon rendering remain to be checked in Phase 5. No service worker or offline behavior was added.
- The relative manifest ID `/` is scoped to each origin. Installing from `apexai.app` and `apex-ai-blue.vercel.app` creates separate origin identities; domain migration must be handled deliberately.

**Phase 3 status** — Implemented and production-served. Both Vercel production projects built the Phase 3 commit successfully, and both serve `/service-worker.js` with HTTP 200. Offline navigation, cache isolation after sign-out/account switching, and update activation have not been runtime-tested.

#### Phase 3 — Service worker and safe offline behavior

- Add a service worker through the approach supported by the current client build. Define cache versioning, activation, old-cache cleanup, and user-visible update/reload behavior.
- Cache the app shell and explicitly selected versioned static assets only. Do not cache authenticated API responses, credentials, student profiles, plans, tests, answers, or AI output.
- Handle offline navigation with a clear, branded status or fallback page that does not imply that private or server-backed features are available.
- Ensure service worker registration and failures cannot block normal browser use, sign-in, or app startup.
- **Exit check:** source review confirms only public shell/static assets are cached and API paths bypass the worker; production worker delivery is verified. Full offline launch, protected-route behavior, and update lifecycle remain pending the browser/device checks in Phase 5.

#### Phase 3 implementation and production check

- Added `client/public/service-worker.js`. It caches the root app shell, Vite assets referenced from the shell, and an explicit list of public icons/manifest files. API, health, readiness, non-GET requests, and cross-origin requests bypass cache handling.
- Navigation is network-first. The root shell is saved for network failure; hashed build assets use cache-first; explicit stable public files use network-first with cached fallback. Activation removes older APEX shell caches when the cache name is advanced.
- Added production-only, non-blocking registration in `client/src/pwa.js`. A waiting worker is announced to the app; the student chooses Reload to apply it.
- Added an accessible connectivity/update status notice in `client/src/App.jsx`. It explicitly says sign-in and study data need a connection. No offline writes, private API caching, or background submission queue was added.
- Both Vercel production projects built commit `253e2be1b3c60408ab7dfc132a7e2b39aca66800` with state Ready. The service-worker URL returned HTTP 200 from each project deployment.
- No local build, automated tests, browser offline simulation, sign-out/account-switch check, or installed-device check was run. Production delivery is observed; cache behavior and user experience while offline still need runtime verification.

**Phase 4 status** — Brief mobile-oriented check completed on `apex-ai-blue.vercel.app`; no clear PWA-specific defect required a code change. Proceeded to Phase 5 checks on this alias only. The separate `client` Vercel deployment and custom domains are out of scope.

#### Phase 4 initial check — focused deployment

- Browser inspection was limited to `https://apex-ai-blue.vercel.app`. The readiness route returned `{"success":true,"database":"connected"}`.
- The unsigned home page first showed “Getting your academic space ready” while `/api/v1/auth/me` returned HTTP 401. The endpoint returned valid JSON saying authentication is required. On a later observation, the loading state had cleared and the landing page rendered. The signed-out 401 is expected; the initial delay is observed but its cause was not established.
- The login and registration routes rendered in the same live browser session. A compact workspace view showed the dashboard, bottom quick navigation, and More menu. The login screen and student pages were not all checked in a phone-sized viewport; installed-device behavior remains unverified.
- No clear mobile-specific PWA defect was found in this brief pass, so no application code changed. Standalone checks remain part of Phase 5.

#### Phase 4 — Mobile and installed-app behavior

- Review mobile layouts and key student flows in browser and standalone modes: landing, registration, login, session restore, dashboard, plans, assessments, syllabus, and AI pages.
- Check safe-area spacing, keyboard and viewport behavior, scroll handling, touch target sizes, dialogs, back navigation, loading states, and connection/error messaging. Fix only issues relevant to the PWA scope while preserving the ordinary web experience.
- Confirm API calls still use the existing secure HTTPS origins and existing authentication behavior from an installed app.
- **Exit check:** core account and study flows remain usable in a narrow mobile browser and installed PWA, including refresh and protected deep links.

**Phase 5 status** — Public production and authentication round-trip checks passed on `apex-ai-blue.vercel.app`. Installation, actual offline behavior, and update activation remain unverified. The owner explicitly directs proceeding to Capacitor packaging without more PWA checks.

#### Phase 5 — PWA verification and web rollout

- Verify manifest and icon loading, install/launch, online navigation, offline shell, protected-route behavior, cache boundaries, sign-out, app update, and recovery after reconnect.
- Run the existing project checks and production build, plus browser/device checks available in the environment. Report source-inspected behavior separately from runtime-verified behavior.
- Deploy through the existing web release process after checks. Confirm the live HTTPS origin serves the intended manifest and service worker scope, then retain a rollback path by reverting the PWA assets/registration and clearing the service worker cache if needed.
- Review hosting impact: static assets add some bandwidth/storage and build work; API, database, and AI usage continue under current providers. No new backend is planned for PWA installation.
- **Exit check:** a deployed PWA passes the agreed checks on supported Android browsers and the web app remains usable without installation.

#### Phase 5 checks completed so far — 21 December 2026

- Only `https://apex-ai-blue.vercel.app` was checked. Root, manifest, worker, 192px icon, 512px icon, and maskable icon returned HTTP 200 with expected content types. `/ready` returned HTTP 200 and reported the database connected.
- Unsigned `/api/v1/auth/me` returned HTTP 401 with JSON `UNAUTHENTICATED`, as expected. The browser sign-in form accepted the user's secure sign-in; the protected dashboard rendered with the signed-in account.
- Refresh restored the signed-in session. Using the app's Sign out control returned to the public landing page. A direct visit to `/plans` after sign-out redirected to `/login`.
- Source review confirms the session cookie is HttpOnly, Secure in production, SameSite=Lax, and expires after seven days. Logout increments the user's token version and clears the cookie; API routes require the auth middleware. These source findings align with the observed login/session/logout/redirect flow.
- The deployed browser exposed a compact workspace layout with bottom quick navigation and a More control. The sign-in screen rendered and was exercised on the desktop-width view. No app code change was needed in this brief Phase 4 review.
- Not verified: installing the PWA, going offline and checking shell/cache behavior, signing out while offline, applying a waiting service-worker update, or reconnect recovery. The available browser session did not expose offline controls or a standalone installed mode. No local build or automated test suite ran in this environment.
- **Phase 5 remains open** until offline and update behavior are exercised in a browser/device that supports those checks. Continue to Phase 6 only after the owner accepts this limitation or those runtime checks become available.

**Phase 6 status** — Debug APK built and delivered. The owner accepted the outstanding Phase 5 runtime gaps and asked to proceed without more checks.

#### Phase 6 implementation and result

- Added `apex_work/client/capacitor.config.json` using app ID `com.apexai.app`, display name `APEX AI`, and only `https://apex-ai-blue.vercel.app` as the hosted app origin.
- Added `.github/workflows/android-debug-apk.yml` to build a debug APK reproducibly on GitHub Actions. Capacitor 8 and Android API 36 are used because the runner SDK package feed did not provide API 37 required by Capacitor 9.
- Build run 50767466006 succeeded on commit `ec7de337ecd9e619e58cd1cfa032a72a8eb53338`. The extracted APK was saved and delivered.
- This is a debug WebView wrapper around hosted content: internet is required, no native permissions or plugins were added, and it is not signed for Play Store release. No device install or WebView runtime/authentication check was performed.
- Phase 5's PWA installation, offline cache behavior, update activation, and reconnect recovery remain unverified as accepted by the owner. A separate release build and native device validation are still needed before store distribution.

#### Phase 6 — Capacitor Android wrapper (completed for debug APK)

- Package the existing hosted client with Capacitor while preserving the approved production origin, current API proxy, and cookie-based authentication design.
- Keep native permissions and extra capabilities out unless a later student feature needs them.
- Produce a retrievable debug APK and document its internet, signing, and validation limits.
- **Exit check:** debug APK is built and available to the owner. This does not certify installed-device runtime or a store-ready release.

### Costs, limits, and risks

- PWA installation uses the existing website and does not require a separate app-store release. Ongoing costs remain the current hosting, database, and AI provider costs; additional static asset traffic may have a small hosting impact.
- Capacitor itself is an open-source wrapper, but Android build/signing and store distribution add maintenance work and may involve account, device, or release costs. Confirm current requirements before any store publication.
- Offline support is deliberately limited to the static shell unless a later feature explicitly designs encrypted, user-scoped offline data and conflict handling.
- Service worker cache mistakes can expose old or cross-account information; default to no private API caching and test logout/account switching.
- WebView behavior can differ from Chrome. Do not assume successful PWA installation proves the Capacitor app's authentication, navigation, or keyboard behavior.
- A browser can change installation UI and support over time. Treat install prompts as browser-controlled where required and provide a clear route for users to install through browser menus.

### Cross-feature compatibility checks

- **Authentication:** trace token/cookie persistence, expiry, refresh, logout, and multi-account switching. Ensure caches never restore a logged-out user's private screen or share data across accounts.
- **Routing:** test direct navigation and refresh for public and protected paths, query/hash routes, and the standalone start URL against production fallback rules.
- **API and AI:** preserve current API URLs, CORS rules, credentials, timeouts, and error handling. Offline requests should fail visibly and safely; do not queue study submissions or AI requests silently.
- **Student data:** do not alter models, database records, or API contracts for PWA installability. Cache invalidation must not affect saved plans, attempts, progress, or assessments.
- **Accessibility and device behavior:** verify keyboard/viewport, safe areas, color/theme behavior, and screen-reader labels for any install/update/offline UI.
- **Deployment:** make manifest, icons, and service-worker paths work under the actual site base path and hosting rewrites; confirm releases and rollbacks replace cached code safely.



### Connected deployment inspection — 21 December 2026

- Vercel lists two production projects linked to `Iyio-dev/Apex_ai`: `apex-ai` (aliases include `apex-ai-blue.vercel.app`) and `client` (aliases include `apexai.app` and `www.apexai.app`). Both latest production deployments are Ready from the config-alignment commit.
- Both latest build logs show `npm ci` and `vite build`, matching the nested client config's effective commands. The Vercel project details tool did not return the configured Root Directory, so its exact setting remains unconfirmed.
- Render lists `Apex` at `apex-k15z.onrender.com`, with its newest live backend deployment from 20 December and automatic deploys on commits. A separate `Apex_ai` service at `apex-ai-d7sd.onrender.com` is live on an older November release and has auto deploy disabled. The current Vercel custom-domain project is already associated in source with `apex-k15z`.
- Updated both Vercel proxy configs to the existing `Apex` service at `apex-k15z.onrender.com`. Updated README to distinguish that live service from the separate `apex-api-anjola` Blueprint definition. No Render or Vercel dashboard settings were changed.
- The initial read-only `/ready` request through `apex-ai-blue.vercel.app` returned 404 before correcting the target. After both config files were changed to `apex-k15z.onrender.com`, the newest production deployments for both Vercel projects reached Ready and `/ready` through `apex-ai-blue.vercel.app` returned 200 with `database: connected`. The separate `apexai.app` request was blocked by a Cloudflare challenge, so its own domain was not independently health-checked.

### Android personalization follow-on — requested 21 December 2026

- Replace the generic Capacitor launcher icon with the same APEX brand icon used by the frontend.
- Add a user-facing study notification timer/reminder to the Android experience. The owner selected all three: a daily study reminder at a chosen time, a reminder before study-plan sessions, and a daily-assessment reminder. Plan activities currently store dates but no start time; the app provides an editable usual session-time setting and schedules each plan reminder 15 minutes before that time on its activity date.
- Keep the approved app origin `apex-ai-blue.vercel.app`. Do not add unrelated native features.
- Completed: Android build uses the frontend APEX icon; Capacitor Local Notifications powers daily study, daily assessment, and plan-session reminders. The settings screen requests Android notification permission, uses inexact schedules to avoid special exact-alarm access, stores preferences locally, and explains the date-only plan timing model.
- Initial builds exposed a plugin registration fault: the native plugin was installed transiently and omitted from Capacitor dependency discovery. The core and notification packages are now declared in the client manifest and lockfile; the Android workflow fails if generated native plugin settings omit Local Notifications.
- Clean install and Android build passed on commit `5d35dcc0aa59eee50ff97e1e10bdf51b4e343496` (run 50879137893). Gradle logs confirm the native notification module compiled. The replacement APK was delivered to the owner.
- Device notification permission, actual delivery, reboot persistence, and reminder rescheduling after plan edits were not runtime-verified. The user can resave reminders from Academic Profile after editing a plan.

### Working agreement for phases

- Keep this proposal as the shared source of intent. At the start of each follow-on session, read the four context files and update the phase status here before touching source code.
- Work one phase at a time. Record decisions, exact files/flows affected, checks run, and unresolved limitations in the context records before moving to the next phase.
- Do not treat a planned check as completed evidence. State whether a finding came from source review, local build/test, browser/device runtime, or production observation.
- Phases 1–3 are implemented; Phase 4 received a brief mobile-oriented review and Phase 5 auth round-trip passed on the approved alias. Remaining PWA runtime checks were explicitly accepted as unverified. Phase 6 debug APK packaging is complete; device runtime and store release remain future work.


## Android beta release and website download

**Status** — Complete. GitHub Release `v1.0.0` is public, the live landing page links to the APK, and the public download was fetched and byte-compared with the release asset. The owner confirmed Android install/runtime checks passed. This remains a debug-signed, internet-dependent beta.

### Requested scope

- Publish the latest APEX AI Android APK from GitHub Actions through a GitHub Release.
- Add a Download Android App button to the live APEX landing page.
- Verify that the public download returns the APK and preserve the existing registration, sign-in, walkthrough, and page navigation.
- Do not publish an APK unless its build and downloadable asset are verified.

### Implementation and checks

- Reuse the latest successful Android workflow artifact and verify the APK archive before release upload.
- Gate the one-time release workflow on the specific release-preparation commit and successful Android build. Do not publish from unrelated future APK builds.
- Link the landing-page button to the versioned GitHub Release asset and identify the package as a beta/debug build. State that the wrapper needs internet because it loads hosted APEX content.
- Verify the release metadata and asset URL, compare the downloaded asset checksum with the built APK, and inspect the live landing page for the new button and existing calls to action.
- The owner reports that Android install/runtime checks pass. The APK remains debug-signed, is not a Play Store package, and future builds may not install as in-place updates unless they use a stable release key.
- Release `v1.0.0` asset `APEX-AI-Android-debug.apk` is 5,421,155 bytes. GitHub Actions validated the ZIP, verified APK Signature Scheme v2 and package ID `com.apexai.app`; public `curl` download plus `cmp` succeeded. SHA-256: `d252e498649496fd2ee2e95b4d57ea13779bdd135f7f3c8bd8bde5286fdcee98`.
- Release build: Android workflow run `50941391210`; publish/verification run `50941839673`. Follow-up public-download check used Android run `50942786933` and release verification run `50943177285`; all succeeded. Landing-page PRs #9–#11 merged after successful Vercel preview checks. The production page retains its account/walkthrough actions and now shows the versioned Android beta note.

### Signed-in Android download and dashboard refresh

Complete. PR #12 deployed to apex-ai-blue.vercel.app. Add the same Android download beside the dashboard study action. Give the dashboard a flowing sky-blue and white finish with a dark equivalent. Preserve theme selection, study actions, account state and mobile navigation.

## Clearer student copy and defensive safeguards
Review authored interface text, loading states, account flows, setup, study tasks, admin screens and public errors. Remove filler and private implementation details while retaining practical recovery steps, beta constraints and meaningful disclosures. Tighten error handling and browser protections without changing student records or the API success contract. Track deployment and outstanding review separately.

Implemented in PR #13. Review covered authored copy and privacy controls. No claim of exhaustive vulnerability coverage.

### Public landing page — first visit guide
Implemented. Expand the short walkthrough into a public, readable guide from account creation through the first study session and ongoing use. Cover phone navigation, both programmes, assessment history, AI data sharing and Android reminders. Preserve registration, login, download, theme controls and the existing walkthrough anchor.

## Test Your Understanding and hybrid question generator

**Status — Phase 1 inventory audited, Phase 1B in progress, 22 December 2026.** Application changes remain proposed. The pilot replaces the student's 0–5 syllabus rating with a topic test. A later release exposes the same generator through a custom test builder. Lecturer coverage remains a separate curriculum setting.

### Student experience

1. Open a syllabus topic and choose **Test Your Understanding**. Show the question count, the subtopics the test can cover and any gaps before starting.
2. Take a mixed test drawn from authentic archived JUPEB questions and previously generated AI questions stored in APEX. Keep the default flow simple so students can start without configuring a test.
3. After submission, show the score, answers, explanations and question sources. Break results down by subtopic and thinking skill with counts, such as “Application · 2 of 3 correct”. Distinguish untested objectives from incorrect answers. Suggest a specific revision activity.
4. Choose **Retake** for a different set targeting the same objectives at comparable difficulty. Keep prior results and show changes across comparable attempts. A single high score does not establish lasting mastery.

### How the three services work together

**Assess → identify gaps → recommend → study → practise → reassess → check retention.** Build this loop inside the current Express and MongoDB application. Keep the first version rule-based. No additional infrastructure or machine learning model is planned.

| Service | Inputs | Output and consumers |
| --- | --- | --- |
| Hybrid Question Generator | Test purpose, programme, eligible objectives, student preferences, reviewed inventory and prior exposure | A saved question set with coverage gaps for diagnostics, daily assessments, topic practice, revision and custom tests |
| Topic Mastery Engine | Submitted answers, item versions, assessment conditions and timestamps | A shared summary of demonstrated skills, missing evidence and retention by student, programme, topic and objective |
| Learning Recommendation Engine | Shared summary, timetable, goals, lecturer coverage, plan commitments and revision dates | A prioritised next action and the evidence behind it for the dashboard, study plan, AI guidance and next question selection |

The server computes results and recommendations. AI can explain the evidence and suggest ways to study. Opening the dashboard should require no AI call. When a provider is unavailable, students can still use approved stored questions, receive server-marked results and see the next suggested action.

### Phase 1 findings — 22 December 2026

The read-only Atlas inventory covers the Apex database. These are snapshot counts, not claims about academic correctness or exam authenticity. The two primary repository archives contain 236 topic entries and 1,203 subtopics. The live curriculum differs substantially. Do not reimport the archives over production.

| Live programme | Subject records | Topics | Subtopics | Topic objectives | Subtopics with objectives | Eligible before subject selection |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| JUPEB | 19 | 570 | 620 | 620 | 620 | 60 lecturer-covered |
| JAMB / WAEC | 9 | 106 | 436 | 106 | 0 | 106 |
| Total | 28 | 676 | 1,056 | 726 | 620 | 166 |

JUPEB Physics has 34 topics and 34 subtopics in Atlas versus 32 and 200 in the main archive. Live Dynamics groups forces, friction, equilibrium and collisions under one subtopic. Enrich it with separately assessable objectives while keeping existing identities. The shared track needs subtopic objectives and detailed WAEC source verification.

| Inventory | Entries | Current topic ID | Unmatched |
| --- | ---: | ---: | ---: |
| Central bank | 18 | 0 | 18 |
| Daily generated questions | 250 | 225 | 25 |
| Practice and revision questions | 526 | 421 | 105 |
| Total | 794 | 646 | 148 |

- The 59 daily records include 50 AI sets and nine older sets with 45 bank references. Do not count references as new questions. The 77 practice records contain 474 objective and 52 revision items.
- The 776 generated entries have 760 distinct stems after trimming and lowercasing. Sixteen repeats are a lower bound. Similar inclined-plane and collision problems survived text matching. Of those 776 entries, 621 have objective text and 155 lack it. Across all sources there are 778 distinct normalized stems.
- Of 646 linked generated entries, 614 reference covered JUPEB topics, 30 reference shared-track topics and two reference uncovered JUPEB Thermodynamics. The 43 linked topic IDs include 41 of the 166 eligible IDs (24.7%). Presence alone says nothing about sufficient variety.
- Matched JUPEB entries span Chemistry 273, Mathematics 176, Government 61, Physics 60, Biology 27 and Economics 19. Shared-track entries span Mathematics 20 and Chemistry 10.
- Bank composition is Physics 7, Mathematics 6 and Chemistry 5. All 18 have four options, an explanation and a key present among the options. None has a learning source key or hard rating. One electronic-configuration item is filed under Physics. Recheck subject and answer correctness before relinking.
- Both editorial records are pending Dynamics examples. Zero approved and zero rejected. No original exam provenance was verified. Treat legacy origin as unknown until tied to a paper and cleared for reuse. The current promotion path drops the curated objective and deduplicates by source key only.
- The original Physics pilot had four relevant collision candidates among 13 Dynamics entries, four Vectors and one Kinematics. That leaves at least 151 gaps against the earlier 160-item target before recovery and review. Defer that pilot and use the broader three-subject pilot below.

### Phase 1B — Read-only reconciliation baseline

**In progress.** Compare string representations of references with all 676 live topic IDs before applying lecturer coverage or student scope. Counts below refer to reference occurrences. They must not be added to the question totals as new questions.

| Reference path | Inspected | Unmatched | Consequence |
| --- | ---: | ---: | --- |
| Study plan activities | 222 | 8 | All eight scheduled activities in one of 31 plans can disappear from the scoped view. |
| Plan preference focus topic IDs | 212 | 9 | Preferences can lose focus topics even when activities survive. |
| Topic progress | 148 | 68 | Scoped reads can omit historical ratings. Preserve them as self-reports. |
| Practice header topic IDs present | 32 | 0 | Another 45 headers omit this optional field. Check embedded items independently. |
| Editorial topic links | 2 | 0 | Both remain pending review. |

Across these paths and the question inventory, **77 distinct historical IDs** lack a current target. The first pass used historical question labels and associated subjects. It never inferred a destination from an ID's age or proximity.

| Candidate evidence | IDs | Bank | Daily | Practice | Progress | Activities | Focus |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Same subject and unique case-insensitive JUPEB title | 7 | 0 | 7 | 2 | 9 | 0 | 0 |
| Historical label requires interpretation | 17 | 3 | 18 | 41 | 15 | 1 | 1 |
| No historical topic label in inspected question fields | 53 | 15 | 0 | 62 | 44 | 7 | 8 |

**No mapping is approved.** Seven candidate IDs point to six possible destinations across Chemistry (Electrochemistry, Thermodynamics, Atomic structure), Physics (Thermodynamics) and Mathematics (Algebra, Functions). Two legacy IDs share the Atomic structure candidate. A read-only simulation grouping progress by student and proposed destination found **two duplicate key groups** under the current unique student/topic index. Never apply these replacements in place. Resolve conflicting histories explicitly and retain both originals.

| Historical label | Candidate or review action |
| --- | --- |
| Differentiation and derivative rules | Inspect the 20 associated practice entries against Differential Calculus. Exclude business-specific applications unless confirmed. |
| Motion, Particle kinematics and motion, Projectile motion | Check each Physics item against Kinematics and its objectives. Avoid assigning Mathematics topics with similar titles. |
| Vectors and vector operations | Check Physics Vectors against question content and the original programme. |
| Periodic table and periodicity | Distinguish Periodic Table from Periodicity by objective and course before choosing a destination. |
| Missing label or broad category | Recover from original archives, course codes and academic item content. Keep unresolved records outside current scoring. |

Current JUPEB titles also repeat within a subject. Chemistry has four Practical entries. Biology repeats Reproduction and Literature-in-English repeats Characterization and Set texts. Preserve distinct IDs and verify course context. Name-only imports risk collapsing valid topics.

#### Remaining reconciliation work before migration

1. Use current production IDs as the identity baseline. Reconcile academic meaning against verified course documents. Collect original papers in parallel without bulk imports. Keep any ID-level crosswalk private, with programme, subject, course, original and target IDs, evidence, reviewer, decision and revision.
2. Check conflicts across every historical source. Split ambiguous broad topics at the question level. Keep historical attempt snapshots, scores and timestamps intact. Prefer a reversible alias lookup for historical reads. Never convert old ratings into measured mastery.
3. Resolve the two simulated progress collisions through explicit review. Retain original history and define one active summary per student and destination. Test plan activities and focus preferences together. Verify the question bank, daily history, revision, dashboard, study plans and progress across programme changes and uncovered topics.
4. Before any future write, obtain separate authorization, verify a restorable backup, rehearse on an isolated copy, compare before/after counts and produce a rollback manifest. Require zero silent overwrites, no cross-track links, no lost scores, repeatable results and explicit exceptions. No backup, migration, seeding, deployment or database write was performed in this audit.

Source paths checked include `academicRoutes.js`, `academicService.js`, `studentScope.js`, `scopeFilters.js`, `aiPracticeService.js`, `learningData/loadEvidence.js`, `syllabusArchive.js` and the plan and progress models. The Syllabus, Plans, Progress and Dashboard clients request the corresponding progress, plan, statistics and dashboard endpoints. Visibility effects are inferred from source and aggregate queries. Student sessions were not replayed.

### Implementation roadmap

Phases 1–5 establish the assessment system. Develop 3–5 together behind a feature flag. Phases 6–8 connect existing features before a wider rollout. Phases 9–11 extend the validated system. Reconcile first, build the essential content tools, validate a small reviewed pilot and then expand. Recheck the pilot after each content or scoring change.

| Phase | Priority | Work and integration | Ready when |
| --- | --- | --- | --- |
| 1. Audit the archive and syllabus | Critical | Inventory complete for the inspected collections. Record provenance, coverage and quality gaps. | Counts and unresolved issues are documented above. |
| 1B. Reconcile data and prepare the curriculum | Critical | Resolve historical IDs, protect progress and plans, define measurable objectives and prepare a reversible migration. | Reviewers approve mappings or quarantine exceptions. Backup, rollback and isolated rehearsal are verified before changes. |
| 2. Build content infrastructure | Critical | Extend syllabus and bank schemas, objective management, bulk import validation, AI-assisted tagging, source checks, family detection, versioning, bulk review and coverage reporting. | Editors can preview imports, reject duplicates, trace sources, approve and revoke individual items and inspect gaps. |
| 2B. Seed a controlled pilot | Critical | Review existing candidates first and fill verified gaps across three subjects. | Approximately 150 approved, distinct questions support balanced diagnostics, unseen retakes and delayed checks. |
| 3. Build the hybrid generator | Critical | Assemble a balanced set from verified inventory with filters and exposure history. Return an explanation of shortages. | Tests respect scope and source choices, work without a live provider and detect exhausted families. |
| 4. Build Test Your Understanding | Critical | Add optional syllabus tests, autosave, resume, marking, feedback and comparable retakes. | Reconnecting preserves answers and a retried submission produces one result. |
| 5. Build shared learning evidence | Critical | Combine diagnostic, daily and practice results. Calculate evidence strength and next actions. Rebuild summaries from attempts. | Historical replay matches fresh calculations. Untested, repeated and assisted work remain distinguishable. |
| 5B. Scale seeding after validation | High | Expand in reviewed batches while phases 6–11 proceed. | Pilot checks pass and each batch improves measured coverage without reducing quality. |
| 6. Integrate syllabus, dashboard and progress | High | Replace the rating selector for pilot users and switch statistics to the shared summary. | All three views agree after submission, refresh, programme switching and return to a previous track. |
| 7. Integrate daily assessment and revision | High | Reuse selection for the daily five, activity practice and revision. Incorporate missed objectives and retention checks. | A daily test stays stable once opened. Revision respects plan scope and does not double-count answers. |
| 8. Integrate study plans and AI guidance | High | Feed the same evidence to planning, overview and relevant chat turns. Connect optional session checks. | Recommendations cite real gaps, preserve existing plans and remain useful with sparse evidence. |
| 9. Release Custom Test | High | Expose filters, presets, timing and feedback controls through the shared generator. | Incompatible choices are explained before starting. Easy or repeated practice cannot inflate mastery. |
| 10. Add adaptive revision and reminders | Medium | Schedule delayed checks, adjust intervals from performance and offer opt-in reminders. | A fresh check can update retention. Rescheduling or disabling alerts creates no duplicate reminders. |
| 11. Introduce theory and advanced analytics | Later | Pilot written responses, rubrics, moderation and item-level analysis. | Marking consistency has been checked against human review before results influence recommendations. |

### Content dashboard and staged seeding

Phase 2 should show required, approved, pending and missing **distinct** questions by topic. Calculate shortage as the positive gap between required and approved usable items. Drill down by subtopic, objective, Bloom level, difficulty, source and family. Pending items do not fill gaps. Preview classified imports and keep human approval separate from AI suggestions.

| Phase 2B pilot topic | Existing matched entries | Distinct normalized stems within topic | Provisional approved target |
| --- | ---: | ---: | ---: |
| Chemistry — Mole concept | 53 | 53 | 50 |
| Mathematics — Differential Calculus | 40 | 39 | 50 |
| Physics — Sound Waves | 22 | 22 | 50 |
| Total | 115 | 114 | 150 |

These are candidates. Even if every distinct stem passes review, Mathematics needs at least 11 more and Physics needs 28 more. Extra Chemistry supply cannot fill those gaps. Check academic correctness, mathematical rendering, plausible distractors, explanations, origin, rights, objective fit, cognitive demand and family overlap. Reserve unseen items before using the rest for practice.

After phases 3–5 pass the student pilot, trial cumulative inventory milestones of 500 for frequently studied topics, 2,000 for covered JUPEB topics, 5,000 with priority JAMB / WAEC topics and 10,000+ across the broader curriculum. Use coverage and retake demand to revise these estimates. If results are weak, fix the content or generator and repeat the pilot before scaling.

### Question inventory and selection rules (phases 1–3)

- Audit available questions by programme, subject, topic, subtopic and objective. Confirm archive coverage and reuse permissions before enabling a source. Keep verified JUPEB items within JUPEB. Preserve existing JAMB / WAEC eligibility and show only sources available for that track.
- Extend the question bank with source type, original paper reference (exam, year, paper and question number where available) or AI origin, review status, syllabus links, Bloom level, difficulty and a stable identifier for duplicates and variants. Preserve answer keys and explanations for server-side marking. Leave unknown legacy origins unverified.
- Reuse the existing review and promotion process for stored AI questions. Exclude rejected, revoked, ambiguous and duplicate items. Keep student responses and personal data out of the shared bank. An AI rewrite of an exam question must be labelled as AI-generated.
- Build a test blueprint from the eligible syllabus objectives before selecting questions. Cover every subtopic and objective when the bank and question count allow. Otherwise identify gaps explicitly and offer a longer test or a follow-up covering missed areas. Never claim complete coverage from a partial test.
- Use revised Bloom’s taxonomy to classify the thinking each question requires. **Remember** recalls facts, **Understand** explains ideas, **Apply** solves a problem, **Analyse** interprets relationships, **Evaluate** judges a solution and **Create** produces an original response. Keep cognitive level independent of difficulty. Use suitable MCQs initially. Reserve original work for constructed responses with a scoring rubric and report unsupported skills as untested.
- Select unseen items first, excluding the previous attempt and equivalent variants. If a fresh set is unavailable, show how many new questions remain and offer a shorter test or explicit permission to reuse items. Never silently switch sources, repeat questions or call a live AI provider to fill gaps.
- Support authentic JAMB and WAEC papers where verified for the selected exam, along with approved manually authored items. A shared syllabus does not establish exam provenance. Offer optional live generation only after a separate decision on costs, review and consent. Keep unreviewed output out of scored diagnostics.
- Record format, estimated duration and version. Track observed accuracy alongside the number of attempts and the population tested. Flag surprising results for editorial review before changing difficulty labels.
- Resolve eligibility and test purpose first. Allocate objectives, filter sources and question families, balance difficulty and cognitive demand, then validate coverage and freeze the selected versions. Reserve fresh items for delayed checks where inventory permits.

### Diagnostic design and evidence (phases 4–5)

Start with suggested lengths of 5–8 questions for small topics, 8–12 for medium topics and 12–18 for large topics. Split extensive topics into resumable sections. Adjust for objective coverage and available inventory. Let students continue using APEX without taking a diagnostic.

For Momentum, students might recall a definition, explain direction, calculate a final velocity, analyse a graph, evaluate a proposed solution and design an experiment. A difficult calculation can still test application. Choosing an experiment from a list cannot demonstrate independent design.

| Measure | What to record and show |
| --- | --- |
| Accuracy | Correct answers and denominator by subtopic, objective and attempt. Keep test scores distinct from mastery judgements. |
| Coverage | Assessed objectives out of eligible objectives, with untested areas named. Missing syllabus mappings mean coverage is unknown. |
| Cognitive skills | Results by Bloom level, including unsupported levels. |
| Difficulty | Separate results by difficulty and test mode. Keep self-selected easy practice identifiable. |
| Retention | Performance on unfamiliar, comparable items after a delay. |
| Consistency | Results across independent attempts and dates, with question family repeats identified. |
| Evidence confidence | Explain confidence using sample size, breadth, recency, independent attempts and assistance. Show insufficient evidence where appropriate. |

Avoid a fixed weighted formula until the pilot supports one. A 3/3 result warrants an accurate score and a request for more evidence. A 10/10 repeat after seeing explanations should remain visible as practice. Separate those cases from sustained performance across unfamiliar questions. Never infer a weakness from an unavailable service or missing history.

For example, a student who scores 9/10 on linear momentum, 4/5 on impulse, 3/5 on conservation and 2/5 on elastic collisions has 18/25 correct (72%). Show inelastic collisions as untested. Suggest practising velocity signs in elastic collisions, followed by an unseen problem. Test the unassessed area separately.

### Storage, migration and reliability

| Record | Proposed change |
| --- | --- |
| `Question` and `Syllabus` | Extend current records with reviewed classification, stable objective links, versions and family IDs. Keep existing topic and subtopic IDs. |
| `TopicProgress` | Extend with a rebuildable summary scoped to student, programme and topic. Preserve the original self-rating and its meaning. Review existing unique indexes before migration. |
| `Assessment` and `AIPractice` | Retain history and adapt submitted records into a common evidence format. Count only supported fields for legacy questions. |
| `TestAttempt` | Add diagnostic and custom attempts with owner, scope, mode, blueprint, immutable question snapshots or versions, answers, timing, assistance, marks and status. |
| `StudyPlan` | Link suggested work to gaps and follow-up checks. Preserve edits, dates, completed activities and history. |
| `QuestionExposure` | Add only if querying attempt history becomes too expensive. Track seen items and families per student across modes. |

- The existing evidence loader reads at most 20 recent daily and 20 practice submissions. Use a separate historical rebuild for long-term summaries, with recent performance shown separately. Deduplicate by originating attempt and question occurrence. Do not import the same answer again via practice history or a plan.
- Validate ownership, selections, programme, topic eligibility and deadlines on the server. Keep keys and explanations private until answers are locked. Make autosaves resumable and final submission idempotent. Reconcile interrupted summary updates from saved attempts.
- Retain the original score after edits or revocation. Flag invalidated items, exclude them from future selection and rebuild affected recommendations with an audit trail. Preserve results when a plan is deleted or a subject is deselected. Exclude inactive subjects from current guidance.
- During migration, compare old and new summaries side by side internally. Keep legacy rating writes separate from demonstrated performance. Release the new views together for pilot users. If disabled, preserve new attempts for later restoration. Check desktop, mobile web, installed PWA and Android against the same API.

### Integration with existing features (phases 6–8)

| Feature | Student experience and compatibility checks |
| --- | --- |
| Academic profile and syllabus | Keep goals, subject choices and declared weaknesses as context. Respect OAU lecturer coverage and JAMB / WAEC subject eligibility. Show **Not tested**, latest result, confidence, subtopics assessed, last test date, next action, retake and history. |
| Progress and dashboard | Retire the current 4/5 self-rating rule for mastery. Separate lecturer coverage where applicable, personally assessed syllabus, recent accuracy, weak areas, due reviews, weekly study time and plan completion. Refresh after submission and distinguish unavailable data from zero. |
| Daily assessment | Trial five questions covering two weak areas, one delayed review, one current plan objective and one unassessed area. Reallocate empty categories to eligible fresh items. Preserve the daily limit, saved selection, review history and existing programme-switch behaviour. |
| Topic practice and revision | Use missed skills and fresh variants for activity practice. Preserve resumable batches, plan-specific revision and broader revision. Mark retries after feedback as practice. A student can request a focused retest after revision. |
| Study sessions and reading tracker | Report time invested, work completed and learning demonstrated separately. Offer an optional short post-session check. Compare before and after scores only for comparable sets. Keep reflections separate from test evidence. |
| Personalised study plan | Retain the planning interview, goals and available study time. Recommend subtopic-level activities with a follow-up check. Offer targeted changes for approval instead of rewriting the timetable after every submission. |
| Academic overview | Pass scoped summaries of strong and weak areas, recent changes, retention, untested skills, confidence, study consistency and goals. Preserve STOP, REDUCE, START and REINFORCE, with a practical action and check. Date saved advice so older recommendations are identifiable. |
| Academic chat | Where supported, use only relevant evidence. Offer focused help with a missed skill and allow a full explanation from the beginning. Keep private answers and unrelated profile fields out of prompts. |

**Example 60-minute plan adjustment.** Review conservation for 10 minutes, study elastic collisions for 20, solve past questions for 15, analyse mistakes for 10 and take a 5-minute check. If evidence supports it, the overview can suggest stopping repetitive definition drills, reducing formula review, starting opposing-direction problems and reinforcing impulse calculations. A later unfamiliar question checks retention.

### Custom Test (phase 9)

Give **Custom Test** its own navigation entry. Keep the one-tap syllabus diagnostic available. Offer Quick Practice, Test My Weaknesses, Exam Simulation, Past Questions Only, Challenge Me, Revision and Custom Test presets.

| Control | Options |
| --- | --- |
| Scope | Profile programme, eligible subject, one or more topics and optional subtopics |
| Source | Verified past questions, reviewed stored AI questions or hybrid, with exam and year filters when available |
| Challenge | Easy, medium, hard, extremely difficult or mixed. Individual Bloom levels or balanced selection |
| Length and timing | Available question count, untimed or timed with chosen duration and server-enforced deadline |
| Prior exposure | New, previously incorrect or mixed |
| Feedback | End of test or immediate after locking each answer in practice mode. Keep exam simulation feedback until submission. |
| Format | Objective initially, with theory after rubric validation |

Preview available counts before starting. Offer explicit changes for incompatible filters. Preserve the conditions of each attempt in history. Use custom results as contextual evidence and compare only equivalent conditions.

### Retention, reminders and written work (phases 10–11)

Trial an initial diagnostic on day 0, short review on day 2, fresh application questions on day 7, mixed revision on day 14 and a longer-term check on day 30. Shorten or extend intervals based on independent performance. Coordinate with existing Android daily and study reminders, device permissions and preferred times. Keep due work visible in-app even without notifications.

Introduce written explanations, proofs, experiment design and original solutions with explicit rubrics, partial credit and a review path for disputed marks. Keep ungraded responses pending. Use advanced analytics to identify ambiguous questions, coverage gaps and inconsistent marking before considering predictive models.

### Pilot, rollout and open decisions

1. Pilot Mole concept, Differential Calculus and Sound Waves at Moro once Phase 2B coverage is confirmed. Invite 10–15 students for an optional pilot. Keep the current experience available outside the pilot.
2. Check source labels against original papers, answer keys, Bloom classifications, duplicate families, empty banks and explicit shortage handling. Test network interruption, duplicate submission, unauthorised access, legacy records, track changes, revocation and recovery before widening access.
3. Record completion without help and drop-off separately from learning. Ask students and a reviewer whether the reported gap matches missed work and whether the suggested activity addresses it. Check fresh retake overlap by family.
4. Compare baseline answers with unseen questions on the same objectives at similar difficulty several days after revision. Report participant counts, missing follow-ups and results by skill. Treat this small pilot as directional evidence. Completion or a higher immediate retake score alone cannot establish lasting improvement.
5. Expand only after scope, scoring, deduplication and recovery checks pass and the pilot supports useful recommendations. Resolve failures before enabling more subjects or programmes. Keep a feature-flag rollback path.

**Decisions to validate.** Inventory depth, default test length, source mix, reserved retake capacity, evidence thresholds for confidence and mastery, criteria for extreme difficulty, reminder intervals, written review staffing and whether to enable live generation. Refresh the inventory before each rollout. Production counts are observed. The proposed pilot has not run.

### Phase 2 implementation scope — 22 December 2026

Build the additive bank metadata, preview and transactional JSON import, syllabus validation, duplicate detection, review queue, classification, coverage reporting and editorial controls on a separate branch. Preserve legacy bank visibility until an item is edited or reviewed. No production seeding or migration. Leave unresolved student records untouched. The Phase 1 inventory above predates the targeted repairs. After those repairs, 61 progress links, one focus preference and 130 embedded question links still required reconciliation.

**Phase 2 scope implemented on the review branch.** See [the question bank guide](../apex_work/docs/QUESTION_BANK.md). This supersedes the proposed status for Phase 2 only. The optional classifier suggests cognitive demand, difficulty and time. Humans verify academic classification, source rights and equivalent question families. Phase 1B exceptions remain open. No pilot data has been seeded.

### Phase 2B rollout — 23 December 2026

PR #15 merged. The controlled production import is complete. All 150 AI-generated items await human review, 50 each for Mole concept, Differential Calculus and Sound Waves. Pending items contribute zero approved coverage. Check keys, reasoning, family overlap and suitability for unseen retakes before closing Phase 2B. Keep Phase 1B exceptions separate.

### Phase 2B deployment follow-up — 23 December 2026

Close the legacy API visibility gap and verify the production web address and API readiness. Preserve review states, student records, the Android origin and existing production routing.

The secondary API upgrade and canonical site checks passed. External domains require ownership confirmation before DNS changes. Academic review remains open.

### Phase 3 implementation request — 23 December 2026

Build the shared hybrid MCQ selector behind a disabled-by-default server flag. Use only approved items in the current programme and subject scope. Validate syllabus links and sources, balance objectives, prevent repeated families, explain shortages and freeze question versions. Leave student history and existing assessment flows intact. Student test screens and grading remain later phases.

**Phase 3 server implementation complete, disabled by default.** [API, eligibility and rollout](../apex_work/docs/HYBRID_GENERATOR.md). The simulation used temporary review decisions. The production pilot still requires human approval. Phase 4 handles student delivery, saving answers and marking.

### Phase 4 request — Test Your Understanding

Add optional, flag-gated topic tests to the syllabus using the Phase 3 approved-only generator. Include resumable autosaves, one final server mark, feedback, history and fresh retakes. Preserve historical student records, progress ratings, existing assessments and lecturer coverage. Leave production activation and the shared evidence engine separate.

**Phase 4 implementation complete on the review branch.** See [topic diagnostics](../apex_work/docs/TOPIC_DIAGNOSTICS.md). Production activation awaits reviewed supply and rollout checks. Phase 5 covers longitudinal evidence. Phase 6 connects that evidence to the existing progress views.

### Phase 5 — shared learning evidence

Build a scoped, read-only summary from submitted topic diagnostics, daily answers, topic practice and revision. Keep self-ratings separate. Recalculate on request without a backfill. Skip 5B. The owner will test and review.

Phase 5 server implementation complete. Rebuild summaries on request from current eligible submissions. Leave the evidence flag off until owner review.

### Phase 6 — evidence views

Use the shared evidence response on syllabus, dashboard and progress together. Preserve previous ratings when the flag is off. Keep study time, lecturer coverage and daily results separate.

Phase 6 implemented with the Phase 5 flag. No rating migration. Phase 7 covers daily assessments and revision.

## Phase 7 request
Use approved hybrid selection for daily five, activity practice and revision. Preserve existing scope, saved batches and grading. Owner handles testing.

Phase 7 implementation complete behind HYBRID_ASSESSMENTS. Activation and testing pending.

## Phase 8 request
Connect shared evidence to study plans, academic overview, relevant chat and optional session checks. Preserve saved plans.

Phase 8 implementation complete. Topic help is embedded in evidence cards. Phase 9 deferred by owner.

## Phase 10 request
Derive adaptive revision dates from independent answers and add optional Android reminders with in-app due work.

Phase 10 implementation complete under the shared evidence flag. Android reminders default off.


## APEX intelligence and dashboard update — five phases

**Status** — Planning only. This section was written after reviewing the repository's `main` branch on 27 December 2026. No application code was changed as part of this update. Existing work described below is present in the repository; live production behavior was not independently verified for this review.

### Repository baseline

The repository already contains a substantial learning and AI foundation:

- The dashboard and study plans are implemented, with study schedule and planning services, saved plan flows, progress and evidence views, and a dashboard component.
- AI functionality already includes academic overview and AI practice services, a shared AI router, provider policy tests, generation recovery, and question selection services. Existing code and tests refer to Groq/Groq-compatible routing and provider policies. This does not establish that several providers are fully available as interchangeable production choices.
- Questions and learning evidence already have persistence and reuse paths. The repository includes question-bank and reusable-question tests, daily assessment service, saved assessment work, topic diagnostics, shared learning evidence, and hybrid generator work.
- The existing plans and evidence work already connect academic evidence to study plans, overview, relevant chat, and optional session checks. Existing implementation notes say some components are flag-gated, and activation or owner review can still be pending.
- The dashboard already has evidence views. The requested dashboard redesign is therefore a refinement of the current dashboard, not a new dashboard foundation.
- The feature inventory and proposal history contain older statuses and branch-specific implementation notes. Before implementation, verify the target branch and deployed version against the files and feature flags. Do not treat review-branch completion as proof of production activation.

Relevant code landmarks include `apex_work/client/src/features/dashboard/Dashboard.jsx`, `apex_work/client/src/features/plans/`, `apex_work/client/src/features/analysis/Analysis.jsx`, `apex_work/src/services/aiPracticeService.js`, the AI router and provider services under `apex_work/src/services/`, question-bank and learning-evidence services, and the related tests under `apex_work/tests/`.

### Phase 1 — Explainable AI academic overviews

**Goal** — Give students clear explanations and practical next steps based on their saved academic profile and evidence.

**Already present** — An academic overview feature and service, academic overview tests, programme-scoped context, and evidence integration are in the repository. Existing proposals already call for overview and plans to use shared learning evidence.

**Still proposed** — Review the current output shape and prompts, then make explanations consistently use plain language. Each recommendation should state what the student’s evidence shows, why the recommendation follows, and what to do next. Keep STOP, REDUCE, START and REINFORCE where applicable, with a brief reason and a concrete action for each. Avoid unsupported conclusions when evidence is sparse and distinguish observed results from suggestions.

**Acceptance checks** — A student can understand the summary without AI terminology; each recommendation points to relevant evidence; low-evidence cases say what is unknown; outputs remain scoped to the student’s programme, subjects and current data.

### Phase 2 — Multiple AI provider support

**Goal** — Let APEX use more than one AI provider through one consistent server-side interface.

**Already present** — The repository has a shared AI router and provider policy tests, plus provider-specific configuration and handling. This is a useful base, but the code inventory alone does not confirm that multiple providers are configured, tested end to end, or enabled in production.

**Still proposed** — Inventory current provider adapters, environment variables, models, response formats, timeouts and feature call sites. Define one internal request and response contract. Add or finish adapters only for providers selected for APEX. Configure a primary provider and explicit fallback order per feature, with safe retry rules, structured-output validation, timeout handling, and clear failure reporting. Keep provider credentials on the server. Do not silently retry requests that could create duplicate saved content.

**Acceptance checks** — Overview, chat and question generation can use the configured provider route; a provider failure follows the documented fallback policy; invalid output is rejected or repaired safely; usage and provider failures can be inspected without exposing secrets; tests cover each adapter and fallback behavior.

### Phase 3 — Continue previously generated questions

**Goal** — Let a student return to an existing question set or unfinished attempt and continue from saved progress.

**Already present** — Question-bank storage and reuse, daily assessment services, topic diagnostics, saved assessment paths and tests for reusable questions and recovery already exist. These features cover parts of persistence and reuse. They do not by themselves prove that every AI-generated set can be found and resumed from the student interface.

**Still proposed** — Trace the full lifecycle from generation or question selection through save, display, answer submission and resume. Reuse the existing records and attempt models where possible. Persist a stable question-set or attempt reference, question order/version, submitted answers and completion state. Add a clear Continue action for eligible unfinished work. Define when a completed set may be retaken and how fresh questions are chosen. Preserve the current owner and curriculum scoping, avoid duplicate generation on refresh, and handle expired or unavailable question references clearly.

**Acceptance checks** — Refreshing or reopening an unfinished attempt restores the same questions and saved answers; only the intended student can resume it; a completed attempt remains in history; retakes follow the approved reuse policy; provider outages do not erase saved work.

### Phase 4 — Redesign the dashboard

**Goal** — Make the existing dashboard easier to scan and useful for deciding what to study next.

**Already present** — A dashboard component, study-plan links, daily assessment and progress/evidence data already exist. The redesign should build on these flows and preserve existing capabilities.

**Still proposed** — Review the current dashboard at mobile and desktop widths. Reorder information around the student’s next useful action: continue unfinished work, today’s study plan, daily assessment, and relevant progress or weak-topic evidence. Reduce repeated cards and make empty, loading and error states understandable. Keep navigation accessible and make the layout work for both JAMB / WAEC and OAU JUPEB profiles.

**Completed scope** — Redesign the student dashboard and Progress cards using the existing plan, assessment, syllabus and learning-evidence data. Show programme-specific metrics only where applicable.

**Implemented** — The dashboard prioritizes today’s sessions and daily assessment. Shared progress cards show scoped plan totals, logged time, assessment results and topic evidence or self-ratings. Lecturer coverage is limited to OAU JUPEB.

**Acceptance checks** — Students can identify the next action quickly; key flows remain reachable; the page is usable on a phone; the dashboard shows only data valid for the student’s saved programme and subjects; existing profile and theme behavior remain supported.

### Phase 5 — Put AI chat and chart in study plans

**Goal** — Keep learning help and a readable progress chart within the study-plan experience.

**Already present** — Study plans and planning services exist. Existing proposal notes say Phase 8 connected shared evidence to plans, overview and relevant chat, with topic help embedded in evidence cards. A separate evidence view also exists. This means integration points are present, while the exact requested chart placement and continuity of chat within an individual plan need confirmation in the current branch.

**Still proposed** — Place the AI chart in the study-plan view, using the existing evidence and chart components where suitable. The chart should explain what its measures mean and avoid implying mastery from limited evidence. Add or refine an in-plan chat entry point that carries the selected plan activity, subject, topic, subtopic and relevant student evidence as context. Let the student continue follow-up questions in the same conversation and return to the plan without losing their position. Keep chat responses simple and aligned with Phase 1.

**Acceptance checks** — The chart is visible from the study plan and represents the same scoped evidence used elsewhere; students can ask follow-up questions tied to the selected activity; conversation continuity survives navigation and reload according to the existing persistence approach; chat does not modify saved plans without an explicit student action.

### Delivery sequence and boundaries

Implement in the order above so that clear explanations and provider routing support the later chat experience, and saved question continuity is handled before dashboard entry points promote resuming work. Each phase should first be reconciled against the target branch and feature flags. Reuse existing models, routes, services and components where they already meet the acceptance checks. Record any behavior that remains behind a flag or is not active in production.

This is the implementation proposal. No coding, deployment, provider credential setup, or feature-flag change is included in this documentation update.


### Provider rollout
Use OpenAI first, retain Groq and Cloudflare as backups and verify Cloudflare independently using synthetic data. Keep the other UI changes under review.


### Cloudflare topic help
Clarify the expected JSON, preserve grading checks, and verify Cloudflare alone on Render.


Implemented explicit string output guidance and one bounded retry.


Support an isolated OpenAI check without fallback.


## Question availability during outages
Resume eligible attempts first, serve approved questions before generation, accept shorter sets and allow review when fresh supply runs out. Preserve programme scope and withdrawal checks. Bound provider waits and improve structured output.


Bank-first delivery, revision recovery, short-set scoring and bounded provider attempts implemented. No changes to provider billing.

Session chat and overview follow-up — Add contextual questions and follow-ups per study session and an explicit “I don’t know” choice on each overview question.

Completed in the feature branch. The chart remains separate.

### Progress cards and equation rendering

Remove the study-time metric from Dashboard and Progress. Use a shared KaTeX renderer for generated questions, answers, explanations, and AI guidance. Improve handling of legacy equations and malformed fragments.

**Status** — Implemented and verified locally with build and regression checks.

### Physics chat and math rendering follow-up
Guard against confusing total and vertical speed at the peak. Repair inconsistent LaTeX escaping and verify the student flow before and after release.

Implementation complete. Added regression tests for peak motion, mixed JSON escaping and aligned rows.

Follow-up from live verification: keep numeric horizontal speeds in peak-motion answers and preserve correct component explanations.

Peak speed follow-up complete. Added numeric and signed component tests.

Handle missing opening backslashes observed in vertical launch calculations. Preserve ordinary parenthetical text.

Completed the missing delimiter follow-up with tests for plain equations and prose.

Repair JSON control characters in delimited math after the live provider emitted form feeds for fractions.

Completed control-character recovery with explicit fraction and multiplication cases.

## University preparation rebrand
Implemented and verified locally. Offer JUPEB, OAU JUPEB and JAMB/WAEC. Restrict lecturer coverage to OAU JUPEB across the student experience and services. Generalize public branding.

## Android beta refresh, 27 December 2026
Rebuild the merged APEX client, verify a versioned APK and publish it through the existing website download links.

## AI-first question generation

Use the existing AI provider router first for new daily assessments, study activity practice, full-plan revision and past-topic revision. Fill gaps with scoped, approved bank questions and keep usable questions during outages. Preserve saved attempts and keep Test Your Understanding on its existing approved-bank flow.

Implemented and verified with simulated provider success, partial responses and outages against approved inventory.

## APEX Intelligence growth metrics — Phase 1

Complete on the review branch. Implemented the read-only baseline in analytics-growth.md with bounded database queries, aggregate counts for submitted assessments, activation and retention, an admin view and regression tests. Leave new tracking for Phase 2.

## APEX Intelligence growth metrics — Phase 2

Phase 2A merged and deployed via PR #41. See founder-dashboard.md for the phased tracking design.

### Phase 2B — visits and sign-ins

Deployed via PR #42. Added an opt-in view of public visits, download intent, registrations, successful logins, workspace returns and account activity. Include Lagos time breakdowns, deduplication, consent controls and isolated tests. Keep learning events for 2C.

### Phase 2C — learning activity

Deployed in PR #43. Followed the founder-dashboard learning event plan with opt-in, first interaction, verified completions, mature unfinished counts, repeat usage and outcomes across assessments, sessions, plans and AI. Preserve existing student flows.

### Phase 2D — retention and drop-off

Completed on the review branch. Added the detailed Growth report for new students, activity after a gap, weekly returners, first value and grouped learning events. Keep assessment history separate from optional telemetry and academic improvement. Use full Lagos days and protect small segments.

### Phase 2E — academic improvement

Completed on the review branch. Compare delayed, fresh and comparable topic tests separately from usage. Report score changes, low-score recovery, coverage and exclusions using aggregate admin access.

### Visual analytics before Phase 2F (implemented on review branch)

Review earlier reports with realistic student journeys. Put current counts, daily and weekly changes, retention charts and an admin-only ranking by assessment use first. Keep advice out of the reports. Phase 2F remains on hold.

### Visit and login accuracy (implemented on review branch)

Verify the production URL, check actual aggregate records against the reporting path, fix missing or ambiguous counts and test successful logins, public visits, returns and exclusions. Preserve privacy choices.

### Phase 2F — weekly student activity and traffic (implemented on review branch)

Continue the analytics-only dashboard. Compare weekly submission frequency, new and returning submitters and missed returns. Chart anonymous traffic by day without treating missing history as zero. Keep PR #46 on hold.

### Phase 3A — AI reliability (implemented on review branch)

Show completed AI calls, retries, partial results, failures, timings and token coverage without student identifiers or advice. Retain optional account activity consent.

### Profile-only activity sharing (implemented on review branch)

Remove signup analytics selection, keep account sharing off until enabled in Academic profile, preserve daily totals and explain tracking plainly at signup. Retain existing account choices.

### Simplify growth (implemented on review branch)
Show Today, 7 days and 30 days with aggregate counts, comparisons and one chart. Remove names and recommendations.

### Separate page opens and assessment participation (implemented on review branch)
Show signed-out and signed-in page opens alongside distinct assessment submitters for every date range. Preserve separate login and completion totals.

## Profile onboarding and daily reminders

Complete on the feature branch. Route registrations to profile setup, link missing-profile errors to setup, offer dashboard access and flag missing profiles and unvisited daily assessments in red.

## Professional study interface

Complete on feature branch. Refresh the dashboard, daily assessment and results in light and dark themes. Preserve profile reminders, study actions, real scores and review. Exclude gamification.
