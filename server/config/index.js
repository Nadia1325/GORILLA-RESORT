import dotenv from "dotenv";

dotenv.config();

export const PORT = Number(process.env.PORT || 5000);

const isLocalUrl = (url) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(url || ""));
const trimSlash = (url) => String(url || "").replace(/\/+$/, "");

// Links placed in emails (password reset, booking approve/reject) must point at
// the live website. A localhost default is useless in production, so when no
// real address is configured we use the domain Vercel itself reports — never a
// request header, which an attacker could forge to hijack a reset link.
function publicUrl(configured, localDefault) {
  if (configured && !isLocalUrl(configured)) return trimSlash(configured);
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${trimSlash(vercelHost).replace(/^https?:\/\//, "")}`;
  return trimSlash(configured || localDefault);
}

export const FRONTEND_URL = publicUrl(process.env.FRONTEND_URL, "http://localhost:5173");

export const API_PUBLIC_URL = publicUrl(process.env.API_PUBLIC_URL, `http://localhost:${PORT}`);

export const MANAGER_EMAIL =
  process.env.MANAGER_EMAIL || "resortgorilla@gmail.com";

export const MANAGER_LOGIN_EMAIL =
  String(process.env.MANAGER_LOGIN_EMAIL || MANAGER_EMAIL).trim().toLowerCase();

export const SESSION_COOKIE = "grr_manager_session";
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
