import { Router } from "express";
import { handle } from "../controllers/academicController.js";
import { writeLimiter, aiLimiter } from "../middleware/rateLimiters.js";
import { batch, query, review, id } from "../services/bankValidation.js";
import * as bank from "../services/questionBank.js";
// Mounted after authentication and the administrator role check.
const router = Router();
router.get(
  "/",
  handle((req) => bank.queue(query.parse(req.query))),
);
router.get(
  "/coverage",
  handle((req) => bank.coverage(query.parse(req.query).topic)),
);
router.post(
  "/preview",
  writeLimiter,
  handle((req) => bank.preview(batch.parse(req.body))),
);
router.post(
  "/import",
  writeLimiter,
  handle((req) => bank.commit(batch.parse(req.body)), 201),
);
router.post(
  "/review",
  writeLimiter,
  handle((req) => bank.decide(review.parse(req.body), req.user._id)),
);
router.get(
  "/:id/history",
  handle((req) => bank.revisions(id.parse(req.params.id))),
);
router.post(
  "/:id/suggest",
  aiLimiter,
  handle((req) => bank.suggest(id.parse(req.params.id))),
);
export default router;
