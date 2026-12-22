import AppError from "../utils/AppError.js";
export default function notFoundMiddleware(req, res, next) {
  next(new AppError("We couldn’t find that page.", 404, "ROUTE_NOT_FOUND"));
}
