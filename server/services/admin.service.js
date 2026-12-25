import crypto from "crypto";
import { prisma } from "../db.js";
import { FRONTEND_URL, MANAGER_LOGIN_EMAIL } from "../config/index.js";
import { httpError } from "../httpError.js";
import { sendEmail, notifyManagerDashboardAction } from "./mailer.service.js";
import { appendAudit } from "./audit.service.js";
import {
  passwordMatches,
  setManagerPassword,
  createManagerSession,
  destroyManagerSession,
} from "./auth.service.js";

export const MIN_PASSWORD_LENGTH = 8;
const RESET_LINK_MINUTES = 30;

// Reset tokens are stored only as a SHA-256 hash, so a database leak cannot be
// turned into a working reset link.
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

export async function login(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();

  const emailOk = normalizedEmail === MANAGER_LOGIN_EMAIL;
  const passwordOk = await passwordMatches(password);

  if (!emailOk || !passwordOk) {
    await appendAudit("manager_login_failed", { email: normalizedEmail });
    // Don't block login if email notification fails
    void notifyManagerDashboardAction("Unauthorized manager login attempt", {
      attemptedEmail: normalizedEmail || "No email provided",
      result: "Denied",
    });
    throw httpError(401, "Incorrect email or password. Only the authorized manager account can sign in.");
  }

  const token = await createManagerSession(MANAGER_LOGIN_EMAIL);
  await appendAudit("manager_login", { email: MANAGER_LOGIN_EMAIL });
  // Don't block login if email notification fails
  void notifyManagerDashboardAction("Manager logged in", {
    managerEmail: MANAGER_LOGIN_EMAIL,
    result: "Successful",
  });

  return token;
}

export async function logout(token) {
  await destroyManagerSession(token);
  await notifyManagerDashboardAction("Manager logged out", {
    managerEmail: MANAGER_LOGIN_EMAIL,
  });
}

export async function deleteMessage(id) {
  const deleted = await prisma.message.findUnique({ where: { id } });
  if (!deleted) throw httpError(404, "Message not found.");

  await prisma.message.delete({ where: { id: deleted.id } });
  await appendAudit("message_deleted", { messageId: deleted.id, email: deleted.email, name: deleted.name });
  void notifyManagerDashboardAction("Guest message/comment deleted", {
    messageId: deleted.id, guestName: deleted.name, guestEmail: deleted.email,
  }, `message-delete:${deleted.id}`);

  return deleted;
}

export async function deleteSubscriber(id) {
  const deleted = await prisma.subscriber.findUnique({ where: { id } });
  if (!deleted) throw httpError(404, "Subscriber not found.");

  await prisma.subscriber.delete({ where: { id: deleted.id } });
  await appendAudit("subscriber_deleted", { subscriberId: deleted.id, email: deleted.email });
  void notifyManagerDashboardAction("Subscriber deleted", {
    subscriberId: deleted.id, subscriberEmail: deleted.email,
  }, `subscriber-delete:${deleted.id}`);

  return deleted;
}

const GENERIC_RESET_MESSAGE = "If that email belongs to the manager account, a password reset link has been sent to it. Check the inbox (and the spam folder). The link works for 30 minutes.";

export async function requestPasswordReset(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (normalizedEmail !== MANAGER_LOGIN_EMAIL) {
    await appendAudit("manager_password_reset_failed", { email: normalizedEmail });
    void notifyManagerDashboardAction("Unauthorized password reset attempt", {
      attemptedEmail: normalizedEmail || "No email provided",
      result: "Denied",
    });
    return GENERIC_RESET_MESSAGE;
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000);
  await prisma.adminReset.upsert({
    where: { id: 1 },
    create: { id: 1, token: hashToken(token), expiresAt },
    update: { token: hashToken(token), expiresAt, usedAt: null },
  });

  const resetUrl = `${FRONTEND_URL}/manager/reset-password?token=${encodeURIComponent(token)}`;
  const expiresText = expiresAt.toLocaleString("en-US", { timeZone: "Africa/Kigali", dateStyle: "medium", timeStyle: "short" });

  try {
    await sendEmail({
      from: `Gorilla Recreational Resort <${process.env.GMAIL_USER}>`,
      to: MANAGER_LOGIN_EMAIL,
      subject: "🔐 Reset your Gorilla Resort manager password",
      html: `<div style="font-family:Arial,sans-serif;max-width:650px;margin:auto;padding:28px;background:#f8f3e9;border-radius:18px;color:#172016"><h1 style="margin-top:0">Reset manager password</h1><p>A password reset was requested for the Gorilla Recreational Resort manager dashboard.</p><p><a href="${resetUrl}" style="display:inline-block;padding:14px 20px;background:#0b1d0a;color:white;text-decoration:none;border-radius:8px;font-weight:bold">RESET PASSWORD</a></p><p style="font-size:13px">Or open this link: <br><a href="${resetUrl}">${resetUrl}</a></p><p>This link works once and expires in ${RESET_LINK_MINUTES} minutes (${expiresText}, Kigali time). If you did not request it, you can ignore this email — your password stays the same.</p></div>`,
    });
  } catch (error) {
    console.error("Reset email failed:", error);
    throw httpError(503, "The reset email could not be sent right now. Please try again in a minute.");
  }

  await appendAudit("manager_password_reset_requested", { email: MANAGER_LOGIN_EMAIL });
  return GENERIC_RESET_MESSAGE;
}

async function findValidReset(token) {
  if (!token) return null;
  const reset = await prisma.adminReset.findUnique({ where: { id: 1 } });
  if (!reset || reset.usedAt || reset.expiresAt <= new Date()) return null;
  const expected = Buffer.from(reset.token);
  const actual = Buffer.from(hashToken(token));
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  return reset;
}

export async function checkResetToken(token) {
  const reset = await findValidReset(String(token || ""));
  return { valid: Boolean(reset), expiresAt: reset?.expiresAt || null };
}

export async function resetPassword(token, password) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw httpError(400, `Choose a password with at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > 200) {
    throw httpError(400, "That password is too long.");
  }

  const reset = await findValidReset(token);
  if (!reset) {
    throw httpError(400, "This reset link is invalid, already used, or expired. Please request a new one.");
  }

  // Mark the link used first so it can never be replayed.
  await prisma.adminReset.update({ where: { id: 1 }, data: { usedAt: new Date() } });
  await setManagerPassword(password);
  await appendAudit("manager_password_reset", { email: MANAGER_LOGIN_EMAIL });
  await notifyManagerDashboardAction("Manager password changed", {
    managerEmail: MANAGER_LOGIN_EMAIL,
    result: "Successful — all devices were signed out",
  });
}
