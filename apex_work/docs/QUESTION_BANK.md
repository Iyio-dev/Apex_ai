# Phase 2 question bank

## Admin workflow

1. Under **Content admin → Import & review**, choose a programme and topic. Check the course code and ID suffix where titles repeat. Open **File requirements and syllabus IDs** to see subtopics and permitted objectives, then download the template. Add missing objectives through the existing syllabus editor first.
2. Replace placeholders and upload one UTF-8 JSON array with 1–50 items, up to 900 KB in the browser. Mixed topics are allowed. The Learning Data JSONL export has a different schema. Promote curated examples from Learning Data instead.
3. Review row errors and family warnings. A preview writes no documents. Correct the source file and preview again if a question fails. A successful import creates pending items in one transaction. Repeating an import cannot silently overwrite a question.
4. Filter by status. Expand **Review classification** for each selection. For old questions, record the actual source or leave them unclassified. AI suggestions are optional. The button sends only the stem and choices to the existing provider after an explicit click. Check them for personal information first. A suggestion fills difficulty, Bloom level and seconds locally. It cannot grant approval.
5. Select questions on the current page. Confirm the source, reuse rights, privacy and academic accuracy before approval. Give a reason for rejection or revocation. Each batch succeeds or fails as a unit. After a conflict, reload the queue and recheck the changed records.
6. Select a topic to compare the planning target with approved question families. The target is local to the current view. One family can span multiple groups, so do not add group counts to estimate unique coverage. Only current syllabus links qualify. Lecturer eligibility and individual question exposure still need checking at test selection time.

## Record format

Use IDs and an objective from the same live syllabus. The following example illustrates the structure with fictional IDs.

```json
[
  {
    "subject": "Physics",
    "topic": "000000000000000000000001",
    "text": "What is the average speed for 10 m travelled in 5 seconds?",
    "options": ["1 m/s", "2 m/s", "3 m/s", "4 m/s"],
    "correctAnswer": "2 m/s",
    "explanation": "Divide the distance by elapsed time to get 2 m/s.",
    "difficulty": "easy",
    "metadata": {
      "programme": "oau_jupeb",
      "subtopic": "000000000000000000000002",
      "objective": "Calculate average speed",
      "origin": "manual",
      "family": "distance-time-average-speed",
      "bloom": "apply",
      "seconds": 60
    }
  }
]
```

- Programme values are `oau_jupeb` and `jamb_waec`. Each multiple-choice item has exactly four distinct options and the key is the exact answer text.
- Use `easy`, `medium`, `hard` or `extreme`. Choose `remember`, `understand`, `apply`, `analyse` or `evaluate`. Use 5–7200 seconds and a lowercase family slug. Written responses are outside Phase 2.
- Use `manual`, `ai_generated`, `adapted` or `past_question`. Adaptations require a source reference. Authentic papers require metadata fields `exam` (JUPEB, JAMB or WAEC), `year` (number), `paper` (include subject), `number` (string) and `reference`. Reviewers verify authenticity and permissions.
- The server rejects identical stems in a topic after Unicode NFC and whitespace normalization. Case matters in formulas. Original paper identity uses subject, examination, year, paper and question number. Repeated families trigger warnings. Detecting equivalent rewordings still needs editorial judgement.

## Operations and compatibility

The admin-only API is under `/api/v1/admin/learning-data/bank`. GET the queue with topic, status and offset filters, GET /coverage or /:id/history. POST /preview with rows, then POST /import with the same rows and returned preview digest. POST /review with action, versioned items, note and confirmation. POST /:id/suggest is optional and rate limited.

Use a replica set or Atlas with permission to establish the bank indexes and run transactions. Indexes are sparse for legacy records. No seed, student migration or backfill runs at startup. Existing questions without a status keep their original scoped visibility until reviewed or edited. New manual entries, promotions and imports require approval. The old delete endpoint archives records. Prior versions remain available to administrators. Removing Learning Data approval revokes the linked bank copy.

A rollback to an old server that ignores bank status could expose pending questions. Keep the status-aware reader in place or disable student bank access before rolling back. Test against an isolated replica set before deployment. Run `npm test`, `npm run check`, `node --test --test-concurrency=1 integration/*.mjs` and the client production build. The integration tests use loopback and random test databases.

## Reusing newly generated questions

The Learning Data corpus reads daily assessments, objective tests and revision
attempts directly, regardless of AI provider. Saving the attempt captures the
question even before submission. Unfinished drafts cannot be approved. Future
generators should save validated MCQs through these paths. Keep bankId on any
reused question. Never capture private chat, profile data or raw AI responses.

1. In Learning Data, check the finalized question, answer, explanation and
   difficulty. Remove personal details before confirming privacy and accuracy.
2. Approving the example or saving a confirmed manual example now queues a
   pending question in the same transaction. Existing bank deliveries and
   duplicate stems are skipped. The promotion action remains available for
   previous approvals. A retry never replaces or republishes a linked copy.
3. In Import & review, check the pending copy. Only exact syllabus objectives
   and unambiguous subtopic matches are prefilled. Complete the classification,
   including family, timing and Bloom level. Approve only after academic review.
   Withdrawing Learning Data approval revokes the linked copy. If you change an
   already queued example, verify the bank copy separately before publication.

No backfill runs. This does not switch on bank-based assessment delivery.
