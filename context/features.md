# Existing APEX features

This inventory reflects the current workspace, including the programme compatibility update. Live PWA checks have covered `apex-ai-blue.vercel.app` only; do not infer status for other domains.

## Accounts and academic profile

- Public landing page, student registration, sign-in, session restoration, sign-out, and a protected student workspace.
- Responsive desktop and mobile navigation with light, dark, and system appearance settings.
- Academic profiles offer JUPEB, OAU JUPEB and a shared JAMB / WAEC track. The saved programme and three or four selected subjects determine eligible syllabus content. Students can preview available topics and update their goals, strengths, and weaknesses. The JAMB / WAEC subject picker uses database syllabus records. The local shared archive was verified with nine subjects and 106 topics.

## Syllabus, progress, and dashboard

- Browsable syllabus for selected subjects. OAU JUPEB uses lecturer-covered topics and course groupings. General JUPEB and JAMB / WAEC show all syllabus topics in the selected subjects. Topic details can include subtopics, objectives, required skills, and question types where the syllabus records provide them.
- Lecturer coverage and predicted-next flags managed by authorized content staff. Students can record their own level of understanding for eligible topics.
- Progress and statistics from saved topic ratings, assessments, plans, and study activities.
- Dashboard with the day's schedule, assessment status, a learning snapshot, recent activity, and a carousel for the latest saved AI recommendations.
- Private activity history with category filters and pagination for profile, plan, assessment, progress, and AI actions.

## Study plans and sessions

- Manual plans, syllabus-based generated plans, and personalized AI plans.
- Guided AI planning interview covering goals, obstacles, topic priorities, study availability, preferred format, and session duration. AI plans use the academic profile, syllabus, and available performance evidence.
- Programme-scoped saved plans with editable schedules and activities. Students can add, update, delete, reschedule, and mark activities as completed, and personalize individual sessions with subtopics, objectives, and interests.
- Study activity and time totals derived from recorded plan activity.

## Assessments and practice

- Daily personalized assessment with five multiple-choice questions, server-side grading, scores, explanations, and saved reviews. Daily and practice results retain their original programme. Switching programmes after opening a daily assessment makes the new selection available for daily practice the following day.
- On-demand topic practice linked to plan activities. The number of questions adapts to syllabus coverage. Generation is saved in sections and can be resumed before submission.
- Plan revision assigns one question per visible activity in resumable batches. Broader past-topic revision uses five questions.
- Server-side marking and post-submission feedback for generated practice. Latest topic scores and paginated practice history are available, including scores from deleted plans.
- Personalized topic selection uses recent submitted daily and practice results when sufficient evidence is available.

## AI academic guidance

- Guided academic overview with five questions and recommendations grouped into Start, Stop, Reduce, and Reinforce. The analysis page and dashboard use the latest saved overview for the current programme and subjects.
- Authenticated academic analysis API that uses the student's academic context and recent performance evidence when available.
- Shared AI routing for plans, assessments, practice, overview, and analysis, with configured Groq and Cloudflare fallback and validation of generated output.

## Content administration and Learning Data Engine

- Content admin workspace for authorized editors and admins to manage programme-specific syllabuses, topic coverage, objectives, skills, question types, and question-bank entries. Administrators can upload a reviewed JAMB / WAEC JSON archive from Content Admin. The upload merges the full batch in a MongoDB transaction and preserves existing topic and subtopic IDs.
- Admin-only Learning Data workspace at `/admin/data` with topic performance summaries, learning activity metrics, and provider diagnostics.
- Searchable, filterable, paginated explorer for stored daily and practice questions, with grading details from submitted attempts.
- Editorial review of question copies, including approval, rejection, revocation, difficulty, tags, and notes. Admins can add manual examples tied to syllabus topics.
- JSONL export for approved examples on the displayed page and explicit promotion of approved examples to the question bank, with duplicate controls.
- AI provider attempt telemetry with filters for provider, feature, outcome, and date.

- Guided plans support dated availability, topic selection order, deadline limits, focused five-question revision and unfinished session recovery. AI Overview supports exact timed sessions and persistent retry feedback.

- Planner templates and editable answer examples help students start. Activities share syllabus subtopics, falling back to labelled study focus. Each overview insight includes practical follow-up steps.

- New structured overview responses use a first action, practice task and check per insight.

- The five overview questions offer three editable responses each. Planning offers three profile-based templates and editable study notes. Questions adapt to the chosen goal and obstacles.

## Student interface
The dashboard links to plans when sessions remain. Guided setup starts collapsed for returning planners with saved plans. AI Overview highlights selected examples and shows progress. The shared mark displays a Christmas cap each December in local time.

- Shared APEX branding uses one reusable logo mark across the landing, authentication, student workspace and loading screens. The browser title and public description identify the JUPEB, JAMB and WAEC audience.


## Public information and search

- The public landing page explains the current OAU JUPEB and shared JAMB / WAEC tracks, the study tools, an account walkthrough, and the distinction between illustrative preview content and real student data.
- The client HTML provides a concise title and description, canonical URL, social share metadata, Organization and WebSite structured data, and an APEX favicon. Public robots.txt and sitemap.xml files identify the public homepage for crawlers.
- Personal and APEX social profile links are not yet published; the owner deferred supplying the profile URLs.

## PWA identity

- The Vite client serves a linked web app manifest with APEX name, standalone display, root launch/scope, theme colors, 192px and 512px PNG icons, and a maskable icon. Apple standalone metadata and touch icon are included.
- On `apex-ai-blue.vercel.app`, the manifest, three PNG icons, and service-worker script returned HTTP 200. A compact workspace view and public auth routes rendered. PWA installation, actual offline cache behavior, and update activation remain unverified.


## PWA offline shell and status

- Production-only service-worker registration caches the public root app shell, its Vite build assets, and listed public manifest/icon files. API, health/readiness, cross-origin, and non-GET requests bypass service-worker caching.
- Offline navigation can return the previously cached root shell. The UI states that sign-in and study data require a connection. No private response caching or offline write queue is provided.
- A waiting worker is announced in the app and applied after the user selects Reload. Offline recovery, logout/account switching, and update behavior remain to be runtime-verified.


## PWA authentication check

- On `apex-ai-blue.vercel.app`, sign-in succeeded, refresh restored the session, app sign-out returned to the public landing page, and opening the protected `/plans` path after sign-out redirected to login.
- The signed-out `/api/v1/auth/me` request returned the expected 401 JSON. Student data and API traffic are not cached by the service worker according to source review; this cache boundary has not yet been exercised offline in a browser.


## Capacitor Android package

- Added a Capacitor 8 Android debug wrapper with application ID `com.apexai.app` and app name `APEX AI`. Its WebView targets only `https://apex-ai-blue.vercel.app` and keeps the existing same-origin HTTPS API and cookie authentication flow.
- GitHub Actions built and uploaded the debug APK successfully on commit `ec7de337ecd9e619e58cd1cfa032a72a8eb53338` (run 50767466006). The APK is available as a direct test package; it is not release-signed or ready for Play Store publication.
- The wrapper loads hosted content and therefore requires an internet connection. Android installation, WebView sign-in, navigation, and runtime behavior were not tested on a device.


## Android branding and study reminders

- The Capacitor Android build uses the APEX PWA icon as its launcher icon.
- The Academic Profile includes native reminder controls for a daily study reminder, a daily assessment reminder, and study-plan sessions. Users can choose reminder times; session alerts use an app-level usual study start time and fire 15 minutes before sessions on scheduled dates because activities currently store dates without start times.
- Reminders use the declared Capacitor Local Notifications dependency, included in generated Android Gradle settings, and save preferences on-device. The site explains that notifications are available in the Android app. Delivery and plan-update rescheduling were not verified on a physical device.


## Android beta download

- GitHub Release [`v1.0.0`](https://github.com/Iyio-dev/Apex_ai/releases/tag/v1.0.0) provides the `APEX-AI-Android-debug.apk` package. The live landing page has a Download Android App button pointing to GitHub's latest-release asset URL.
- The public asset URL was fetched successfully and its bytes matched the release asset. The archive, APK v2 signature, and package identity `com.apexai.app` also passed CI checks. The owner reports Android installation/runtime checks passed.
- This is a debug-signed beta, not a Play Store app. It loads hosted APEX content and needs internet; future builds may require removing this version before installing an update if the debug signature changes.

## Dashboard Android download and colors

The Overview welcome area includes Download Android App alongside the current study action on the live APEX site. It shares the landing link and supports narrow screens and light, dark and system themes. Production verified on apex-ai-blue.vercel.app.

## Interface copy and response privacy

The planner guides students back to their subject selection without displaying database records. Sign-in copy covers JUPEB, JAMB and WAEC. AI sharing and Android beta notices remain visible.

## Public student guide

The public landing page has a student guide available before sign-in. Eight linked sections cover registration, profile, syllabus, planning, study sessions, practice, progress and AI, plus optional Android reminders.

## Phase 2 question bank — deployed

Content admin now has an administrator-only **Import & review** tab with syllabus-aware JSON templates, batch preview, transactional import, classification, optional AI suggestions, version history, batch decisions and topic coverage by family. Manual edits and promotions enter pending review. Students retain access to scoped legacy and approved bank entries. See [the operator guide](../apex_work/docs/QUESTION_BANK.md).

Both Render APIs run the status-aware question bank as of 23 December 2026. Use https://apex-ai-blue.vercel.app/ for production web and Android verification.

## Phase 3 hybrid question generator

A server flag gates the [preview and set APIs](../apex_work/docs/HYBRID_GENERATOR.md). They use confirmed approved questions only, enforce current student scope and source filters, and report coverage gaps and exhausted families. A saved set freezes versions and private marking data. Existing student flows continue unchanged.

## Phase 4 topic tests

[Optional syllabus diagnostics](../apex_work/docs/TOPIC_DIAGNOSTICS.md) provide saved answers, server marking, solution review, skill breakdowns, recent results and fresh retakes. Both server flags default to off. Self-ratings remain separate until the evidence rollout.

## Phase 5 shared evidence

GET /api/v1/academic/evidence accepts an optional topic ID. The authenticated student receives topic scores, latest attempts, confidence, objective gaps, Bloom and difficulty breakdowns, delayed evidence and next actions. SHARED_LEARNING_EVIDENCE defaults to false.

## Phase 6

Syllabus, dashboard and progress share evidence metrics and recent topic history when SHARED_LEARNING_EVIDENCE is enabled. The legacy rating controls remain available with the flag off.

## Phase 7
HYBRID_ASSESSMENTS enables fresh approved daily questions, activity batches and plan or past-topic revision. Daily selection targets two weak areas, a delayed check, current plan focus and an untested topic. Spare slots use fresh eligible questions. Missed revision topics link to diagnostics when available.

## Phase 8
Shared evidence informs personalised plans, dated overview guidance and topic-specific AI help. Learners can accept a study step without changing session times. Completed or partial sessions offer a short topic diagnostic when available.

## Phase 10
When shared evidence is enabled, independent results set the next review per objective and subtopic. Progress and the dashboard surface due topics. Topic tests and bank assessments prefer fresh questions on due objectives where available. Android users can separately enable revision alerts in their profile.


Cloudflare topic help specifies two text fields and retries once on malformed JSON or rejected content.


The server supports an OpenAI-only synthetic topic help check.


Daily and revision serve up to five approved questions, including shorter sets and review when fresh supply runs out. Topic practice prioritizes approved material.

Each plan activity has AI chat with follow-ups and a clear button. Each overview prompt accepts an editable “I don’t know” answer.

### Student dashboard and progress cards

The dashboard prioritizes today's unfinished study sessions and daily assessment state. The progress snapshot uses scoped study-plan completions and daily results. Progress shows topic evidence when enabled and self-ratings when the evidence endpoint is disabled. Lecturer coverage appears only for OAU JUPEB.

KaTeX renders math in student assessment questions and reviews, study sessions and chat, topic help, syllabus details, AI Overview, dashboard advice, and question moderation views. The Dashboard and Progress cards omit logged study minutes.

Study chat and topic help distinguish vertical velocity from total speed at the highest point. Shared equation rendering handles mixed single and double delimiter escaping.

For peak-speed follow-ups with an explicit horizontal velocity in m/s, use its magnitude under the stated no-drag assumption.

The shared renderer recognizes simple variable equations with a missing opening escape.

Known JSON escape damage is repaired inside formulas before KaTeX rendering.

Android beta downloads on the landing page and dashboard use the latest GitHub release asset and explain possible reinstall requirements.

## Assessment question sources

New daily assessments, study activity practice, full-plan revision and past-topic revision use the configured AI provider order first. Valid partial results are kept and gaps can be filled from the approved question bank. Existing attempts resume from their saved questions. Test Your Understanding uses approved bank questions.

## APEX Intelligence growth metrics

Administrators can open Learning data → Growth to review registration, valid profiles, submitted daily and practice assessments, active and weekly meaningful learners, estimated activation and exact-day and following-week retention. Counts reflect saved records. See [metric definitions](analytics-growth.md).

## Growth overview revision

Learning data opens with Growth. Compare two complete seven-day periods, daily signups and submissions, new-student participation, today so far, and current session states. Older metrics remain expandable.

## Optional activity reporting

Learning data → Visits & logins shows explicit sign-ins, workspace visits, repeat visits, grouped Lagos hours, signup attribution, profile saves and public download intent. Student registration and Academic profile control account sharing. The landing footer controls separate browser sharing. Both default off.

## Study activity

Administrators can see assessment starts and submissions, attempts still unfinished after 24 hours, study sessions due, use on multiple days, AI delivery and optional helpfulness votes. Students can start, pause and resume a session without changing its completion status. Academic profile includes a separate, optional Learning statistics setting.

## Retention and drop-off

Learning data → Growth → See who returned and where students stopped compares 7 or 28 complete Lagos days. It shows repeat and lapsed participation, the first-week signup sequence, median time to submission and four weeks of returns. Grouped events and signup sources use separate voluntary samples.

## Learning outcomes

Learning data → Learning outcomes compares first and later scores using matched, verified questions. Academic profile → Group score comparisons controls participation separately from optional activity logs. The report shows exclusions, topic changes and how many students crossed 60% after starting below it.

### Visual analytics review branch

Growth includes same-time daily comparisons, weekly metric cards, selectable two-line graphs, a four-week retention chart and a separate admin-only list of the ten most active assessment users. Signup steps, plan statuses, login hours, tool adoption and matched scores have bar charts. See founder-dashboard.md for definitions.

### Visit and login accuracy — review branch

/admin/data?tab=usage opens Visits & logins. Daily page loads, student logins, staff logins and combined successful logins are separate from optional shared visits and distinct signed-in students. Growth reads the same daily student login totals.

### Phase 2F — weekly activity

Growth compares students practising on one day versus multiple days and shows how many completed at least three daily or practice assessments across two or more days. Select a card to see four weekly totals. Expand Weekly retention to see first recorded submissions, consecutive weeks and returns after a gap. Visits & logins has a selectable daily chart for each counter.

### Phase 3A — AI reliability

Learning data → AI requests shows seven days of completion rates, partial results, failed calls, recoveries, response time, provider performance and token coverage. History filters now include all five providers and topic help.

### Registration privacy

New accounts start with activity sharing off. Registration displays an expandable privacy notice. Academic profile controls opt-in and erasure of optional account events. Daily counters and saved academic records continue independently.

### Simplified student growth
Growth now opens with registered students and four selectable totals for Today, 7 days or 30 days. Active means a unique student submitting daily or practice work in the period. Student logins include repeats. The named ranking and separate growth detail tabs are retired. Admin tools remain available separately.

### Growth traffic and participation
Page opens and Students who submitted lead the five cards. Guests and signed-in students contribute visible page loads, including reloads. Staff loads are excluded when identified. Participants count once per selected range and once per submission day.

## Academic profile onboarding

Registration opens Academic profile. Returning students see a red setup indicator on the dashboard action, avatar and navigation until a profile is saved. Profile errors link to setup. Once setup is complete, a red indicator on the dashboard and desktop and mobile navigation marks today's unopened assessment. Opening today's questions clears it. Viewing history alone leaves it visible.

## Professional study interface

The dashboard leads with daily practice and today’s plan. Students answer one daily question at a time, revisit choices before submitting, then expand solutions or filter missed answers. Score-only history remains available. Both themes use the same controls.
