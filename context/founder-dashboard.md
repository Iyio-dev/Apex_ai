# APEX founder dashboard

Open **Learning data → Growth**. Start with one question each week. Did the students who practised last week come back?

## Read the first screen in one minute

1. **Who came back?** If 6 of 10 students submitted again, 4 did not submit again that week. They might still have read a plan. Ask a few what happened before assuming they left.
2. **Who joined?** Check how many new accounts have a valid profile now and how many submitted by the end of the week. A recent signup had less time. Wait for a full seven days before comparing onboarding changes.
3. **What did they finish?** One student can submit five assessments. Keep both numbers visible. Open the daily breakdown to see daily assessments and practice separately.
4. **What should we try?** Pick one problem. Watch a student repeat the task. Change one thing and check the next group.

These are illustrative examples. No live student data belongs in this document.

| Pattern | First check | Small test | Evidence to review |
| --- | --- | --- | --- |
| Signups rise, first submissions stay flat | Watch the path from registration to the first question | Give the student one clear next step after saving subjects | Students who submit within seven days out of all new students with seven full days |
| Assessment starts rise, submissions fall | Check question loading, errors and resuming a saved attempt | Resume the same attempt on reopening | Submitted attempts out of started attempts after 24 hours, plus error counts |
| Students finish once and rarely return | Ask what they planned to study next | Offer a next-day revision task after submission | Students submitting again the following week out of last week's submitters |
| Plans grow but sessions remain scheduled | Separate future sessions from overdue sessions | Offer a shorter first session | Sessions marked complete out of sessions due, with reschedules shown separately |

### A practical first experiment

Observe five willing new students on their own phones. Ask each to register, choose subjects and submit an assessment without coaching. Record the first point of confusion and whether they finish. If two encounter the same obstacle, fix that step first. Repeat with five different students. Treat this as usability evidence. Compare mature weekly groups over several weeks before making a growth claim.

## What the review found

The existing admin area mixes question review, dataset work and AI operations with growth. The previous default opened the content summary. The Growth screen mixed today, rolling windows, calendar weeks and lifetime totals. The first change opens Growth and moves detailed tables under a disclosure. Content staff retain their existing permissions. The other admin tabs remain available.

The personal activity feed is written after successful requests. A later edit of a completed session can generate another completion message. Practice generation can also resume. Never count feed titles as unique attempts or session finishes. The login controller returns a session and the app restores it through /auth/me. Those actions answer different questions. Provider logs count technical attempts and contain no student IDs.

## Evidence from real products

| Source and check | Implication for APEX |
| --- | --- |
| [Buffer public dashboard](https://buffer.com/metrics) groups acquisition, customers and revenue. [Founder Joel Gascoigne's early report](https://buffer.com/resources/idea-to-paying-customers-in-7-weeks-how-we-did-it/) tracked conversion alongside signups. | Keep signup, use and repeat use separate. Buffer's public page cannot tell us which individual signups returned. |
| [Duolingo former product lead Jorge Mazal](https://www.lennysnewsletter.com/p/how-duolingo-reignited-user-growth) describes comparing new, current and returning learners. | Compare the same people across periods. A stable total could hide a completely different set of students. |
| [Duolingo 2025 annual report](https://www.sec.gov/Archives/edgar/data/1562088/000162828026012494/duol-20251231.htm) reports 52.7 million daily and 133.1 million monthly active users for Q4. Dividing them reproduces 39.6% after rounding. | That ratio describes frequency across the audience. It cannot tell us which students returned. Do not use it as an APEX retention target. |
| [Y Combinator on startup metrics](https://www.ycombinator.com/library/KR-key-startup-metrics) explains following groups that joined together. | Compare people given the same time to return. Keep exact-day details available for investigation. |

These checks used public reports and a public dashboard. No private startup dashboards were accessed. Company reports describe their own products. Usage alone cannot establish academic improvement.

## Build in small releases

### 1. Read existing records — implemented on the review branch

Use the existing admin-only GET /api/v1/admin/learning-data/growth. All dates use Africa/Lagos. The report returns grouped counts without student identities.

- Compare yesterday and the six days before it with the preceding seven days. Count distinct student accounts that submitted a daily or practice assessment in each window. Returned students are the intersection. Show the count out of the earlier group. An empty earlier group has no rate. Flag fewer than ten as too small for confident interpretation.
- Count registrations from account creation. Restrict the new-student figures to the same registration window. Current subject and programme validity describes the saved profile today. Submission is independent of current profile status. These counts can overlap and are not ordered steps.
- Show one row for every day, including zero days. Keep today separate. Aggregate saved plan activities by current status across all dates. A future session cannot be called abandoned. Deleted plans disappear. A self-reported completion is not proof of time studied.
- Only explicit student roles are included. Review legacy accounts with missing roles separately. Add a test-account flag before treating figures as a clean baseline. Keep older metrics labelled with their own windows. Retain the original assessment-only definition when future sessions are added.

### 2. Logins and visits — implemented for review

First implement a short notice, age-appropriate choices, withdrawal, event expiry and deletion tests. Then instrument the following events. Report the first reliable tracking date. Before that date show “Not tracked yet”.

| Event | Source and counting rule |
| --- | --- |
| visit_started, download_clicked | With permission, use a random short-lived visit key. Keep only approved source and campaign codes, platform and unknown. Clicks measure download intent. |
| registered, login_succeeded, logout | Server confirms registration or explicit sign-in or sign-out. Count a login once per successful auth action. Registration is separate. Never save credentials, cookies or tokens. |
| workspace_opened | Record an authenticated foreground visit after 30 minutes away. Ignore token checks, retries, polling and tab refreshes during that visit. |
| profile_completed, profile_updated | Record the first valid saved profile once, then count later edits separately. |

Show daily unique visitors, new accounts, students signing in, total sign-ins and returning signed-in visitors. Group explicit logins by Lagos hour across four complete weeks. Suppress hours with fewer than five students. Show a broad time band where possible. A signed-in student can study for days without another login. Avoid inferring the best reminder hour from sparse login data.

### 3. Learning events — implemented for review

| Area | Events | Check before counting |
| --- | --- | --- |
| Daily, practice, revision and topic tests | requested, ready, started, resumed, submitted, failed | Use the saved attempt ID and type. Start at first interaction. Submission must be server confirmed. Retry and resume keep the same attempt. |
| Plans | created, generated, opened, edited, deleted | Separate manual and generated plans. Count a saved plan once. |
| Study sessions | scheduled, started, paused, resumed, partial, skipped, rescheduled, completed, reopened | Store a timestamp for each actual status transition. Only first completion per session contributes to unique completions. Reopening changes the current status. |
| AI overview, chat and help | requested, delivered, failed, feedback_given | Count one logical request across provider retries. Save only outcome, feature and an optional structured helpfulness choice. |
| Other study tools | syllabus_viewed, progress_saved, past_question_opened, revision_opened, reminder_opened | Count a deliberate action once. Distinguish opening a resource from finishing it. |
| Reliability | generation_failed, submission_failed, recovery_succeeded | Use safe error categories and duration ranges. Separate provider retries from final student outcomes. |

For each feature show distinct students, students using it on two or more days, total actions, starts, completions and errors where applicable. Show unfinished after 24 hours only for mature started attempts. Recompute late completions. For study plans use sessions due by the cutoff and show rescheduled work separately. Never classify a generated set as started.

### 4. Deeper reports — retention, events and learning outcomes ready for review

Keep a single home screen. Tap a number for more detail.

- **New students** shows registration → valid profile → first submission in that order within seven days. Count only accounts with a complete observation window. Show median elapsed time among completers and the number still waiting. Keep anonymous traffic separate unless a permitted link exists.
- **Returning students** separates first-time, consecutive-week and returning-after-a-gap submitters. A student whose previous history is incomplete stays unclassified. Show who returned by count, without publishing names.
- **Events** groups date, feature, action, outcome, number of students and total occurrences. Offer 7 and 28 full days. Use programme at event time and hide groups below five. Include approved campaign, platform and unknown only after coverage is adequate.
- **Learning outcomes** compares fresh questions of similar difficulty and topic after a delay. Show how many students have both scores and who was excluded. Keep it separate from usage.

## Implementation and release checks

Use a strict event allowlist, server time, version, source and a unique action key. Use a restricted internal student reference only where repeat use needs it. No names, raw URLs, free text, answers, prompts, responses, IP addresses or device fingerprints in the analytics store. Propose a 90-day raw-event expiry with deletion on withdrawal or account removal. Rebuild affected summaries. Keep anonymous visit keys short lived. Separate operational logs from analytics. Restrict reports to admins and reject arbitrary filters.

Write asynchronously after confirmed actions. Deduplicate retries with a unique index. Bound the queue and database time, count dropped writes and flag missing coverage. Analytics failure must leave learning usable. Check successful sign-in versus session restore, midnight, double submission, resumed practice, repeated status saves, old accounts, deletion, staff access, no data, slow connections and provider failover.

Before release, ask a founder to answer in 30 seconds how many joined, how many returned, how many finished and what to investigate next. Record misunderstandings. This human comprehension test remains outstanding.

## Phase 2B review guide

Open Learning data → Visits & logins. The original Growth view keeps its saved assessment and registration counts. This new report is a separate, voluntary sample. Never divide its sign-ins by all registrations to claim a retention rate.

- **Opened today** counts students with a workspace visit starting today. **Signed in today** counts students who successfully entered credentials. A restored session can produce a visit without a sign-in. A visit crossing midnight remains on its starting day.
- **Visits** begin after 30 minutes without a recorded foreground or interaction signal. Signals are throttled to once per minute. Only the signal is sent. No keystrokes, page paths, touch coordinates or scroll positions are collected. Tabs share a server-side inactivity window per account.
- The daily view expands from seven to 28 Lagos calendar days including today. The first observed event in the period marks the start of the displayed sample. Missing history cannot be filled in. The hourly view needs five distinct students in a given hour over the reporting period. Repeat visits can occur on the same day.
- Registration leaves account activity sharing off. Students can enable sharing in Academic profile. Valid legacy signup choices are ignored. Signup sources only cover earlier opt-ins. Disabling clears optional account events and the visit timestamp. It leaves academic records intact. Accounts that opt in later do not generate past signup or profile events.
- The public landing footer offers a separate browser choice for visits and Android clicks. Approved labels are whatsapp, linkedin, school and friend for utm_source or ref, and jamb, waec and jupeb for utm_campaign. Unrecognized values become unknown. Public visits use a random code renewed after 30 minutes away. Signup receives approved labels only with its own permission. No browser code is attached to the account.
- Turning browser sharing off requests deletion by the codes still available on that browser. Clearing browser storage loses the codes. Browser events are best effort, and blocked requests, closed tabs or clients that send false signals can affect counts. One download click per visit is counted. There is no install signal.
- Only aggregate totals leave GET /api/v1/admin/learning-data/usage. Public breakdowns require five events per label. No individual usage timelines are available. The raw collection has a 90-day TTL index. Database expiry is asynchronous. Deleted or withdrawn accounts drop out of reports immediately. Startup and daily maintenance remove up to 1,000 stale account events per run and clear old inactivity timestamps.
- Auth and academic actions do not wait for analytics writes. The in-process queue admits 32 concurrent jobs and reports dropped jobs since process startup. A restart can lose unfinished jobs. Voluntary sharing and incomplete capture mean counts are directional.

### Before merging

Review the consent wording for the intended student age groups and confirm the rollout audience. Check a fresh registration, an existing signed-in account, opt-out and a shared device. The release does not backfill. Use the isolated MongoDB replica-set integration suites in apex_work/integration/usage.mjs and learning-data.mjs. Verify the expiry and unique indexes after release. Rebuild the Android package separately for users running installed bundled assets.

## Phase 2C review guide

**Open Learning data → Study activity.** This is a separate voluntary sample for the last 28 Lagos calendar days, including today. The previous Growth and Visits & logins reports keep their definitions. Students choose Learning statistics in Academic profile. Existing activity-sharing permission does not automatically enable the new events.

### How to read the numbers

- **Assessment starts** require a first answer interaction on a saved daily or practice attempt, or a saved answer in a topic test. A ready set alone never counts. Reopening and answering again can count as a resume. Attempts use a student and assessment type plus the unique daily date or saved attempt ID. The server confirms submissions. Starts may be missing if an interaction request failed, the student used an older client or the start predates the reporting window.
- **Still unfinished** counts starts at least 24 hours old in the displayed period without a recorded submission. The denominator includes only those mature starts. A late submission removes the attempt from this count. Work in progress, connection failures and restarts can all explain the gap. Ask students before drawing conclusions.
- **Study sessions** now have start, pause and resume controls. They save state without estimating time. Students can still mark work complete directly. A first completion is counted once per saved session within retained event history. Status changes, skipped sessions, partial work, reopening and rescheduling remain separate. A continued partial session creates a new scheduled item.
- **Due sessions** use current dates and statuses of saved sessions from the report window, after the student's sharing choice and before today. Future sessions are excluded. Deleting or rescheduling work changes this snapshot. A completion event can describe work with a different due date.
- **Repeat use** means use on at least two distinct Lagos dates per feature. Ready sets, scheduling and failures alone do not count. Plan opens measure opening the plans screen. Past assessment details and revision opens are tracked separately.
- **AI outcomes** count one completed application request across internal provider retries. Failures here are handler errors, excluding requests stopped earlier by authentication, validation or rate limits. A delivered response is not proof of accuracy. Optional yes/no votes are linked to a delivered response and counted once. No chat text, answers, scores, notes or prompts are copied into learning events.
- **Coverage** is best effort. The analytics queue is shared with Phase 2B. Browser signals, especially notification opens, require the updated client. Android notification actions require a rebuilt app and a device check. The oldest retained event is not necessarily the original release date.

### Data handling

GET /api/v1/admin/learning-data/learning is admin-only and returns grouped statistics. User and resource references stay server-side. Client interaction routes accept a small allowlist and check ownership before recording assessment starts. Opting out removes optional events and keeps study data. Account deletion and consent changes exclude rows from reports immediately. Startup and daily cleanup remove stale records in batches. Raw events have a 90-day TTL. A fresh opt-in starts a new measurement period.

Before rollout, check the new choice on a student account and submit a short practice assessment. Confirm the report shows one submission, then withdraw and confirm the optional rows disappear. Use the isolated integration/learning-usage.mjs suite for repeatable checks. Confirm indexes after deploying and keep the new release separate from historical reporting.

## Phase 2D review guide

Open Growth and expand **See who returned and where students stopped**. The extra reports load only when opened. GET /api/v1/admin/learning-data/retention and /event-groups under the same admin prefix accept only days=7 or days=28. A complete day ends at midnight in Lagos.

- Count each student once per period across daily and practice submissions. Compare equal adjacent periods. Earlier students split into those who returned and those with no further submission in the latest period. A student who practised before both periods and skipped the earlier period has returned after a gap. With no older submission evidence, accounts predating both periods stay unclassified. A missed period alone cannot establish churn.
- The funnel covers registrations in the selected number of days ending seven days before the current day. Give every account 168 hours to save a valid profile then submit a first assessment. Exclude today. Show more recent registrations separately as waiting. New profile inserts capture the validated save time. For older valid profiles use the creation date as a labelled estimate. Conflicting order or missing timestamps are uncertain. Median time includes only ordered completions.
- The four weekly comparisons use seven full days each, ending yesterday and at seven-day intervals before it. Use counts alongside percentages. Empty denominators have no rate. Legacy accounts missing a student role and deleted records are outside these counts. Test students remain indistinguishable.
- The grouped event view requires five distinct consenting students per day, tool, action and programme. Show the most recent 100 qualifying groups. Only new submission events can carry the saved attempt programme. Never infer a past programme from today's profile. Signup groups require five distinct students sharing the source, campaign and platform across the selected period. Anonymous visits are never linked here. These opt-in counts are separate from assessment retention.
- If profile drop-off dominates, watch a student choose subjects. If students finish profiles but do not submit, test finding and submitting an assessment. Review the next mature group before judging any change.

## Phase 2E review guide

Open Learning data → Learning outcomes. The admin-only GET /api/v1/admin/learning-data/outcomes endpoint computes the comparison on demand. Students opt in separately through Academic profile → Group score comparisons. Turning it off excludes them from subsequent reports without deleting academic work. Rejoining starts a new period.

1. Reuse saved diagnostic, daily and practice records from the current programme and syllabus. Use prior exposure history to identify known repeats. Compare only responses submitted after consent within 90 full Lagos days. Require current bank verification and exclude flagged assistance. Unrecorded help or duplicate wording can still affect results.
2. Within each topic match subtopic, objective, thinking skill and difficulty. For each combination use the first eligible day's responses, then match in time order with distinct fresh questions at least 72 hours after the last baseline response for that combination. Follow-ups must fall within the last 30 complete days. Ignore surplus items. Never select pairs by correctness.
3. Require three pairs per topic. Compute percentage correct on the paired questions, average topics equally within each student, then average students equally. Score differences are percentage points. Overall, topic and below-60% recovery scores require at least five qualifying students in the relevant group. The threshold is descriptive. These are observational comparisons among volunteers who returned. They cannot establish a causal effect or forecast an exam grade.
4. Review the exclusion counts before interpreting direction. If too few learners have follow-ups, offer another test with new questions after three days. If verified coverage is low, review approved bank inventory and objective labels first. Historical results can change when questions are revoked or a student's current subjects change.

Run the diagnostics integration suite against a disposable MongoDB instance. Score summaries are computed in groups of four participants with a 500-participant limit and a time check between batches. An oversized or slow report fails instead of presenting a partial sample. Move to a background aggregation before scaling beyond these limits.

## Visual analytics before Phase 2F

Growth opens on today’s signups, shared logins, students submitting and completed assessments. Yesterday uses the same Lagos clock cutoff. A student who submits a daily assessment and two practice sets counts as one student and three completions. Login coverage depends on voluntary sharing. A failed login report displays a dash.

Choose any weekly card to overlay its seven complete days (solid blue) on the previous seven (dashed grey). Select a point for both dates and counts. Green arrows indicate increases, red arrows decreases. The change is the difference divided by the earlier count. If the earlier count was zero, the card says “From zero”. Weekly student counts deduplicate across days.

Weekly retention counts how many students who submitted in one seven-day period submitted in the next. Four points require five completed weeks of history. A zero denominator breaks the line. Moving from 40% to 50% is an increase of 10 percentage points. Exact days since signup and calendar-week signup cohorts are separate measures under More details.

Most active students uses a separate administrator-only request when names are revealed. It lists up to ten current students by distinct submission days in the seven Lagos dates including today, then attempt count and most recent date. It reads only saved daily and practice records and account names. No optional event history, scores, account identifiers or emails appear. Duplicate names may be indistinguishable. Closing the panel removes names from view. The response is marked private and no-store.

### Scenario checks

With synthetic records across five weeks, compare the card totals to saved daily and practice attempts. Include repeat logins, a day with multiple submissions, an earlier cohort with no submissions, a missed week, a later return, a profile without an attempt, withdrawn consent and a deleted account. Check that the roster drops deleted accounts and that a student or editor cannot read it. Switch charts, inspect each period, refresh and reopen on mobile and desktop. No recommendation feed is part of this branch.

## Visits & logins counting update

Use /admin/data?tab=usage after signing in as an administrator. The original optional usage report remains available below the daily counts. Optional sharing coverage is the current number of participating student accounts out of all student accounts.

- Successful password logins count once per request. Repeated sign-ins count separately. Admins and content editors count as staff. Registrations, failed logins, session restoration and workspace openings are separate. A single atomic increment is attempted before returning success. Counter failures are reported since restart and do not prevent authentication.
- Updated clients send one empty, credential-free load signal per visible document after checking the session. Refreshing counts again. Signed-in staff, background-only tabs and in-app route changes do not count. Loads can include automated traffic. Offline opens, failed requests and older installations may be missed. This measures loads, not unique visitors. Optional landing visits still use their separate 30-minute browser rule.
- The database holds only daily counters keyed by Lagos date with a 90-day expiry and a permanent collection start marker. Optional account withdrawal deletes the linked events. Anonymous totals cannot be linked back or subtracted. They never include account IDs, IPs, paths, session codes or user-level timestamps.
- The rollout day is partial. Unknown days are blank. Weekly login comparisons require complete periods. There is no same-time yesterday login comparison because daily totals contain no event times. Other Growth cards retain their same-time comparison. Do not infer missing login history from registrations, submissions or active sessions.

## Phase 2F — reading weekly activity

Growth uses four consecutive seven-day periods ending yesterday in Lagos. Each student counts once in the one-day or multiple-day group for each period. The three-or-more assessment count is a subset of multiple-day students. Three attempts on Monday alone count as one day. Monday plus Tuesday qualifies for multiple days. This rolling report is separate from the calendar week since Monday.

The retention breakdown counts each current submitter in just one group. A first recorded submission means no earlier saved daily or practice attempt. A consecutive return requires an attempt in the prior seven days. A return after a gap requires an older attempt and none during the prior seven days. Missing students submitted the prior week only. Deleted history can change the first recorded date. Activity in other tools is not included.

Visits & logins keeps today's counts above a graph of the previous seven complete dates. Select page loads, student logins, staff logins or combined logins. A dashed line compares the preceding seven days. Week totals require seven complete days each and the percentage change needs both periods and a nonzero baseline. Missing and partial dates are gaps. Refreshes can add page loads and one student can log in multiple times.

## Phase 3A — AI reliability

Open /admin/data?tab=ai-events as an administrator. The chart covers today and six prior Lagos dates. One router invocation counts once. A retry with the same provider increases HTTP requests. Switching to another provider increases attempts. A complete result after multiple providers counts as a recovery. Partial batches are separate. A failed AI call can still lead to a successful student experience through a local fallback.

The completion rate uses all recorded final results. Missing days are gaps. Older attempts do not identify final outcomes. The median and approximate 95th percentile include retries and failures. Rate limits and invalid results refer to the final response of an attempt. Only attempts reporting both token counts contribute to the displayed sum. Missing costs remain unknown. History filters apply to attempt rows alone.

The final-result writer has a separate limit of 16 pending operations and never delays the student response. A warning covers missed writes detected since process startup. Shutdown may lose pending records. No account reference, prompt, answer or credential enters the final call record.

## Phase 3B — system health

Open /admin/data?tab=system-health as an administrator. Today is partial. Seven dates are displayed, and days without recorded responses have gaps. The report covers completed academic API responses and sign-in, signup and logout. Area labels describe routes, not distinct students. Session restoration, analytics, admin routes and preflight requests are excluded.

HTTP 5xx responses count as server errors. 429 counts as a rate limit. Other 4xx responses include validation errors or wrong credentials. Any status can take three seconds or more. Average time runs from API middleware entry to the server finishing the response. The database ping on refresh is a snapshot. The dashboard cannot measure external availability, abandoned connections, app crashes or network time on a student's phone.

Each server buffers anonymous totals, flushes every 15 seconds and flushes on report reads. A process restart can lose pending observations. Failed batches are flagged since restart and are not replayed because partial writes could be counted twice. Daily records expire after 30 days via a TTL index. No student records are changed.
