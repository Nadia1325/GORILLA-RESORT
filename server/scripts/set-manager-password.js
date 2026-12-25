// Sets the manager dashboard password.
//
//   npm run set-manager-password -- "NewPassword"
//
// The password is stored (scrypt-hashed, never in plain text) in the database,
// which is what the live site checks at every login, and every existing
// dashboard session is signed out. The matching .env lines are printed so the
// local fallback can be kept in step.
import { prisma } from "../db.js";
import { MANAGER_LOGIN_EMAIL } from "../config/index.js";
import { setManagerPassword } from "../services/auth.service.js";
import { MIN_PASSWORD_LENGTH } from "../services/admin.service.js";

const password = process.argv[2];

if (!password || password.length < MIN_PASSWORD_LENGTH) {
  console.error(`Usage: npm run set-manager-password -- "NewPassword"   (at least ${MIN_PASSWORD_LENGTH} characters)`);
  process.exit(1);
}

try {
  const { hash, salt } = await setManagerPassword(password);
  console.log(`Manager password updated for ${MANAGER_LOGIN_EMAIL}. All dashboard sessions were signed out.`);
  console.log("\nOptional — matching .env values:");
  console.log(`MANAGER_LOGIN_EMAIL=${MANAGER_LOGIN_EMAIL}`);
  console.log(`MANAGER_PASSWORD_HASH=${hash}`);
  console.log(`MANAGER_PASSWORD_SALT=${salt}`);
} catch (error) {
  console.error("Could not update the manager password:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
