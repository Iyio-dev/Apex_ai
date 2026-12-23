import { Router } from "express";
import * as service from "../services/topicDiagnostics.js";
import { handle } from "../controllers/academicController.js";
import validate from "../middleware/validateRequest.js";
import { hybridLimiter } from "../middleware/rateLimiters.js";
import AppError from "../utils/AppError.js";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.get(
  "/",
  handle(() => ({ enabled: service.enabled() })),
);
router.use((_req, _res, next) =>
  service.enabled()
    ? next()
    : next(new AppError("Topic tests are unavailable.", 404)),
);
router.get(
  "/:topic",
  handle((req) => service.overview(req.user._id, req.params.topic)),
);
router.post(
  "/:topic",
  hybridLimiter,
  validate(service.startInput),
  handle((req) => service.start(req.user._id, req.params.topic, req.body)),
);
router.get(
  "/:topic/:setId",
  handle((req) =>
    service.read(req.user._id, req.params.topic, req.params.setId),
  ),
);
router.put(
  "/:topic/:setId",
  validate(service.draftInput),
  handle((req) =>
    service.change(
      req.user._id,
      req.params.topic,
      req.params.setId,
      req.body,
      false,
    ),
  ),
);
router.post(
  "/:topic/:setId/submit",
  validate(service.submissionInput),
  handle((req) =>
    service.change(
      req.user._id,
      req.params.topic,
      req.params.setId,
      req.body,
      true,
    ),
  ),
);
export default router;
