import crypto from "crypto";
import { prisma } from "../db.js";
import { MANAGER_LOGIN_EMAIL, SESSION_COOKIE, SESSION_TTL_MS } from "../config/index.js";

import { httpError } from "../httpError.js";

// Credentials from .env are only the starting point; once the password is
// set or reset it lives in the AdminAuth table, which every server instance
// reads at login so a change takes effect everywhere at once.
let managerPasswordHash = String(process.env.MANAGER_PASSWORD_HASH || "");
let managerPasswordSalt = String(process.env.MANAGER_PASSWORD_SALT || "");

export function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

async function refreshManagerCredentials() {
  try {
    const saved = await prisma.adminAuth.findUnique({ where: { email: MANAGER_LOGIN_EMAIL } });
    if (saved?.passwordHash && saved?.passwordSalt) {
      managerPasswordHash = saved.passwordHash;
      managerPasswordSalt = saved.passwordSalt;
    }
  } catch (error) {
    // Keep the last known credentials if the database is briefly unreachable.
    console.error("Could not load manager auth from database:", error.message);
  }
}

export async function loadManagerAuth() {
  await refreshManagerCredentials();
}

export async function passwordMatches(password) {
  await refreshManagerCredentials();
  if (!managerPasswordHash || !managerPasswordSalt) {
    console.error("Manager password is not configured.");
    return false;
  }
  const actual = Buffer.from(hashPassword(String(password || ""), managerPasswordSalt), "hex");
  const expected = Buffer.from(managerPasswordHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Saves a new manager password (hashed with a fresh salt) and signs out every
// existing session, so an old browser cannot stay logged in after a reset.
export async function setManagerPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  await prisma.adminAuth.upsert({
    where: { email: MANAGER_LOGIN_EMAIL },
    create: { email: MANAGER_LOGIN_EMAIL, passwordHash: hash, passwordSalt: salt },
    update: { passwordHash: hash, passwordSalt: salt },
  });
  managerPasswordHash = hash;
  managerPasswordSalt = salt;
  await prisma.managerSession.deleteMany({}).catch(() => {});
  return { hash, salt };
}

export function parseCookies(req) {
  const raw = req.headers.cookie || "";
  return Object.fromEntries(
    raw.split(";").filter(Boolean).map(part => {
      const index = part.indexOf("=");
      return index >= 0
        ? [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())]
        : [part.trim(), ""];
    })
  );
}

export function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`);
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

export async function createManagerSession(email) {
  const token = crypto.randomBytes(32).toString("hex");
  const data = { token, email, expiresAt: new Date(Date.now() + SESSION_TTL_MS) };
  // A session that was not saved would log the manager straight back out, so
  // retry once (the database may be waking up) and otherwise say so clearly.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await prisma.managerSession.create({ data });
      return token;
    } catch (error) {
      console.error("Could not create manager session:", error.message);
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1500));
    }
  }
  throw httpError(503, "The database is not reachable right now. Please wait a few seconds and sign in again.");
}

export async function destroyManagerSession(token) {
  if (!token) return;
  try {
    await prisma.managerSession.delete({ where: { token } });
  } catch (error) {
    console.error("Could not destroy session in database:", error.message);
    // Continue anyway - session cookie will be cleared
  }
}

export async function getManagerSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const session = await prisma.managerSession.findUnique({ where: { token } });
  if (!session || session.expiresAt <= new Date()) {
    if (session) await prisma.managerSession.delete({ where: { token } }).catch(() => {});
    return null;
  }
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.managerSession.update({ where: { token }, data: { expiresAt } }).catch(() => {});
  return { email: session.email, expiresAt };
}
