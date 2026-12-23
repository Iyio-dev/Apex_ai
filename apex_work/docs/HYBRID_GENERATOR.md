# Hybrid question generator

Phase 3 supplies authenticated server APIs for building MCQ sets. The existing library, activity practice, daily limits, scoring and progress are unchanged. Phase 4 will provide the student test interface. The generator never calls a live model.

## Rollout

Leave HYBRID_QUESTION_GENERATOR unset or false by default. Only the exact string true enables generation. Enable on a test server with reviewed inventory first. Restart after a flag change. Disable the flag to stop new requests without deleting saved sets. Each API service has its own flag. Preview does not write sets. First creation needs permission to build the two unique indexes on hybridsets. The service only reads the existing academic collections.

Before enabling for students, inspect approved family coverage by objective and source in Content admin. Pending, legacy, malformed, withdrawn and unconfirmed records cannot supply a set. Linked learning examples require current approval and privacy confirmation. A shared syllabus does not confer exam provenance. Existing JUPEB lecture coverage and profile subject checks apply. Authenticated requests derive the user and programme from the server.

## API

Use the usual APEX session or bearer token. POST /api/v1/academic/hybrid/preview with a JSON body like the following, replacing the example ID with a covered topic from the student's syllabus.

```json
{
  "topics": ["000000000000000000000001"],
  "purpose": "diagnostic",
  "count": 10,
  "source": "hybrid",
  "allowReuse": false
}
```

POST /api/v1/academic/hybrid/sets with the same body plus requestId, a new UUID per intended set. Retry the same body and UUID after a lost response. A changed request or withdrawn snapshot returns 409. A preview is an estimate and does not reserve questions. A successful creation consumes exposure immediately, even if the student leaves without answering.

| Input | Accepted values |
| --- | --- |
| topics, subtopics | 1–10 topic IDs and optionally 1–30 subtopic IDs. Include a subtopic for each selected topic when filtering. |
| purpose | diagnostic, delayed, practice, daily, revision or custom. These are selection policies only. A daily selection does not create or submit a daily assessment. |
| count | Integer from 1 to 50 |
| source | hybrid (default), ai_generated, past_question, manual or adapted. Hybrid can use all eligible origins. |
| exam, year | Optional only with past_question. JUPEB for OAU, JAMB or WAEC for the shared programme. |
| difficulties | Optional list of easy, medium, hard, extreme |
| blooms | Optional list of remember, understand, apply, analyse, evaluate |
| allowReuse | Defaults to false. Request explicit consent before sending true. |

Both endpoints return data.ready and data.report. On shortage the HTTP 200 response has ready=false and no set or questions. Show report.selectable as the maximum shorter length, check canReuse before offering repeats and display the reason. Zero approved supply requires editorial review. Filter gaps require a deliberate filter change. Per-source counts can overlap across variants. For practice, revision, daily and custom requests with at least two fresh families, one is held back from that selection for delayed assessment. This is a per-request allowance, not a permanent assignment.

The selector prioritises fresh families, spreads questions across topics and subtopics, and matches objectives to distinct families. It uses Bloom level, difficulty and origin to break ties. A full-length set may still have coverage gaps. Show report.coverage.gaps and offer a longer or focused follow-up. Coverage describes sampled syllabus objectives, never mastery. Original creation remains untested. Exposure includes saved sets, current-topic daily and practice stems, question IDs and linked learning examples. Unresolved historical links are never guessed or repaired.

A ready creation returns setId, purpose, format and ordered questions with an index, question version, estimated seconds, topic, subject, origin, text and options. Keep the private frozen items, editorial references and answer keys on the server. Future marking must check ownership, current scope and withdrawal before using the snapshot.

## Verification

Run npm test and npm run check from apex_work. Run node --test --test-concurrency=1 integration/*.mjs with QA_MONGO_PORT set to a local disposable MongoDB replica set port. The hybrid test uses a random loopback database. Never run test approvals against the production question bank.
