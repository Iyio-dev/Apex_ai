import AppError from "../utils/AppError.js";

/** Normalize known errors without exposing internal details. */
export function normalizeError(err) {
  if (err instanceof AppError) return err;
  if (err?.name === "ZodError") return new AppError("Validation failed.", 400, "VALIDATION_ERROR", err.issues?.map(issue => ({ field: issue.path.join("."), message: issue.message })));
  if (err?.name === "ValidationError") return new AppError("Validation failed.", 400, "VALIDATION_ERROR", Object.values(err.errors || {}).map(issue => ({ field: issue.path, message: issue.message })));
  if (err?.name === "CastError") return new AppError("Check your selection and try again.", 400, "INVALID_PARAMETER");
  if (err?.code === 11000) return new AppError("A record with this value already exists.", 409, "DUPLICATE_RESOURCE");
  if (err?.type === "entity.too.large") return new AppError("This submission is too large. Reduce its size and try again.", 413, "PAYLOAD_TOO_LARGE");
  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && "body" in err)) return new AppError("We couldn’t read your submission. Please try again.", 400, "INVALID_JSON");
  if (err?.type === "entity.unsupported") return new AppError("This format isn’t supported.", 415, "UNSUPPORTED_MEDIA_TYPE");
  if (err?.name === "TokenExpiredError" || err?.name === "JsonWebTokenError") return new AppError("Please sign in again.", 401, "UNAUTHENTICATED");
  return new AppError("An unexpected server error occurred.", 500, "INTERNAL_ERROR");
}

export default function errorMiddleware(err, req, res, next) {
  if (res.headersSent) return next(err);
  const normalized = normalizeError(err);
  const status = normalized.statusCode;
  // Raw exceptions may contain provider payloads and connection details.
  if (status >= 500) console.error(JSON.stringify({ level:"error", requestId:req.id, method:req.method, status, code:normalized.code }));
  // Forward only intentional client messages. Keep internal service codes in logs.
  const internal = status >= 500;
  const payload = {
    success: false,
    code: internal ? (status === 500 ? "INTERNAL_ERROR" : "SERVICE_UNAVAILABLE") : normalized.code,
    message: internal ? "APEX couldn’t complete that request. Please try again shortly." : normalized.message,
    requestId: req.id,
  };
  if (!internal && normalized.code === "VALIDATION_ERROR") {
    const messages = new Map([
      ["name", "Enter a name between 2 and 80 characters."],
      ["email", "Enter a valid email address."],
      ["password", "Check your password. For a new account, use at least 8 characters. If it’s long, try a shorter one."],
      ["subjects", "Check your subject selection."],
      ["weeklyHours", "Check your weekly study hours."],
      ["examDate", "Check your exam date."],
    ]);
    const fields = [...new Set((Array.isArray(normalized.details) ? normalized.details : []).map(issue => issue?.field).filter(field => messages.has(field)))];
    payload.message = messages.get(fields[0]) || "Check your entries and try again.";
    if (fields.length) payload.details = fields.map(field => ({ field, message: messages.get(field) }));
  }
  if (normalized.retryAfterSeconds) {
    res.setHeader("Retry-After", String(normalized.retryAfterSeconds));
    payload.retryAfterSeconds = normalized.retryAfterSeconds;
  }
  res.status(status).json(payload);
}
