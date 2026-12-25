import rateLimit from "express-rate-limit";

// Tighter limit for auth-sensitive endpoints (login, password reset) to
// slow down brute-force / credential-stuffing attempts.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in a few minutes." },
});

// Login: failed attempts only, so a manager who signs in normally is never
// locked out, while password guessing is capped at 10 tries per 15 minutes.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many failed sign-in attempts. Please wait 15 minutes, or use “Forgot password?”." },
});

// Reset-link requests each send an email, so keep them few.
export const resetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many reset requests. Please check your inbox, or try again in 15 minutes." },
});

// Looser limit for public form submissions, to blunt spam without
// bothering a genuine guest who retries a couple of times.
export const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests from this device. Please try again later." },
});
