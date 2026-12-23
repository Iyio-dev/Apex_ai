# Test your understanding

Phase 4 is an optional syllabus flow. It depends on the [Phase 3 generator](HYBRID_GENERATOR.md). Both HYBRID_QUESTION_GENERATOR and TOPIC_DIAGNOSTICS must be set to true on the server. Keep both off in production until the bank has reviewed supply. Restart after changing flags. Turning off either flag hides the entry point and disables access without deleting saved work.

## Student flow

Open Syllabus, select a covered topic and choose Test your understanding. The server suggests 6 questions for up to two objective targets, 10 for up to eight, or 15–18 for larger topics. If fewer fresh questions remain, students see the actual length before starting. Tests are untimed. Scores measure only the questions answered. No test updates ratings, mastery, study plans or daily limits.

One active test is allowed per student, programme and topic. The server saves selections as they are made. Wait for Saved before leaving. If a connection fails, retry the save. Reloading recovers the last acknowledged server state. Unsent local changes do not survive closing the page. Returning opens the first unanswered question.

After submitting, students see the original score, explanations, missed and untested objectives and skill breakdowns. The latest 20 submissions appear on the topic page. A prior score is compared only when both sets are current and match by subtopic, objective, difficulty and Bloom distribution. Returning to the topic offers fresh families only. Older sets stay associated with their original owner and programme.

## Server contract

All paths below are authenticated relative to /api/v1/academic/diagnostics. Responses are private and uncached.

| Method and path | Behaviour |
| --- | --- |
| GET / | Returns enabled. All other routes return 404 while disabled. |
| GET /:topic | Returns the suggested count, fresh availability, active test and recent history. |
| POST /:topic | Send a fresh requestId UUID and count from 1 to 18. Reuse the UUID to retry a lost start response. Insufficient supply returns ready=false without consuming questions. |
| GET /:topic/:setId | Resume a draft or review a locked result. |
| PUT /:topic/:setId | Send revision and the full answers array. Entries are null or option indices 0–3. Use the returned revision for subsequent writes. Retry the same payload after a lost acknowledgement. |
| POST /:topic/:setId/submit | Send only revision. The server requires a saved choice for every question and atomically stores one score. Duplicate submissions return the same recorded result. |

An optional attempt subdocument lives beside the private HybridSet snapshot. A partial unique index prevents parallel active attempts. Stale changes return 409. Every operation rechecks profile and lecturer scope. Withdrawn or edited questions invalidate unfinished sets. A new start retires the invalid draft. Submitted scores remain intact and affected questions are withheld from review and comparisons. Phase 5 will address evidence aggregation.

## Rollout checks

Use an isolated replica set and run the commands in the generator guide, including integration/diagnostics.mjs. Verify both flags off and on, insufficient approved supply, concurrent submissions, account isolation, programme changes, resumed drafts, revocations and retakes. Check the installed PWA and Android separately before a wider rollout.
