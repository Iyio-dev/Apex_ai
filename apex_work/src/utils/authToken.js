import AppError from './AppError.js';

// One credential source per request avoids ambiguous session identity.
export function extractAuthToken(authorization, cookieToken) {
  if (authorization !== undefined && authorization !== null) {
    if (typeof authorization !== 'string' || !/^Bearer [^\s]+$/.test(authorization)) {
      throw new AppError('Please sign in to continue.', 401);
    }
    if (cookieToken) throw new AppError('Please sign out and sign in again.', 400);
    return authorization.slice(7);
  }
  if (cookieToken) return cookieToken;
  throw new AppError('Please sign in to continue.', 401);
}
