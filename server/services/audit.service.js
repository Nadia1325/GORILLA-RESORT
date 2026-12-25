import crypto from "crypto";
import { prisma } from "../db.js";

// The audit trail is a record of what happened, not part of the action itself:
// if writing it fails (e.g. the database blips) the login, booking or message
// that triggered it must still go through.
export async function appendAudit(action, details = {}) {
  try {
    return await prisma.auditLog.create({
      data: {
        id: `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex")}`,
        action,
        details,
      },
    });
  } catch (error) {
    console.error(`Audit log write failed (${action}):`, error.message);
    return null;
  }
}
