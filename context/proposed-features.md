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
