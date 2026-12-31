const BASE = import.meta.env.VITE_API_URL || "";
export class ApiError extends Error {
  constructor(message, { status, code, details, requestId, retryAfterSeconds } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
export async function api(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}/api/v1${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Check your internet connection and try again.", {
      code: "NETWORK_ERROR",
    });
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError("APEX couldn’t load that information. Please try again.", {
      status: response.status,
      code: "INVALID_RESPONSE",
      requestId: response.headers.get("X-Request-ID"),
    });
  }
  if (!payload || typeof payload !== "object") {
    throw new ApiError("APEX couldn’t load that information. Please try again.", {
      status: response.status, code: "INVALID_RESPONSE",
    });
  }
  if (!response.ok) {
    const message = response.status >= 500
      ? "APEX couldn’t complete that request. Please try again shortly."
      : typeof payload.message === "string" && payload.message.trim()
        ? payload.message
        : "Please check your entries and try again.";
    throw new ApiError(message, {
      status: response.status,
      code: payload.code,
      details: payload.details,
      requestId: payload.requestId,
      retryAfterSeconds: payload.retryAfterSeconds ?? Number(response.headers.get("Retry-After")),
    });
  }
  if ((path === "/academic/profile" && method === "PUT") ||
      (path === "/academic/assessments/daily" && method === "GET")) {
    window.dispatchEvent(new Event("apex:study-change"));
  }
  if(method!=="GET" && (path.endsWith("/submit") || path==="/academic/assessments/daily" || path==="/academic/profile")){
    window.dispatchEvent(new Event("apex:revision-sync"));
  }
  return Object.hasOwn(payload, "data") ? payload.data : payload;
}
export const errorText = (error) =>
  error instanceof ApiError ? error.message : "APEX couldn’t complete that request. Please try again.";
