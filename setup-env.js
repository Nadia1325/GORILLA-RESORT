import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const envPath = path.join(process.cwd(), '.env');

// Read existing .env or create new one
let envContent = '';
if (fs.existsSync(envPath)) {
  envContent = fs.readFileSync(envPath, 'utf-8');
}

// Helper to update or add environment variable
function setEnvVar(content, key, value) {
  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    return content.replace(regex, `${key}=${value}`);
  } else {
    return content + (content ? '\n' : '') + `${key}=${value}`;
  }
}

// Generate password hash and salt (using scrypt to match auth.service.js)
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

const salt = crypto.randomBytes(32).toString('hex');
const password = 'Resort@!123';
const passwordHash = hashPassword(password, salt);

// Update environment variables
envContent = setEnvVar(envContent, 'DATABASE_URL', 'postgresql://neondb_owner:npg_z7jOIKTlvrt1@ep-nameless-sound-ae0af48j-pooler.c-2.us-east-2.aws.neon.tech/gorilla?sslmode=require&channel_binding=require');
envContent = setEnvVar(envContent, 'PORT', '5000');
envContent = setEnvVar(envContent, 'FRONTEND_URL', 'http://localhost:5173');
envContent = setEnvVar(envContent, 'API_PUBLIC_URL', 'http://localhost:5000');
envContent = setEnvVar(envContent, 'MANAGER_EMAIL', 'resortgorilla@gmail.com');
envContent = setEnvVar(envContent, 'GMAIL_USER', 'resortgorilla@gmail.com');
envContent = setEnvVar(envContent, 'GMAIL_APP_PASSWORD', 'wced ieag qmlp rhoc');
envContent = setEnvVar(envContent, 'VITE_API_URL', '');
envContent = setEnvVar(envContent, 'MANAGER_LOGIN_EMAIL', 'resortgorilla@gmail.com');
envContent = setEnvVar(envContent, 'MANAGER_PASSWORD_HASH', passwordHash);
envContent = setEnvVar(envContent, 'MANAGER_PASSWORD_SALT', salt);

// Write to .env
fs.writeFileSync(envPath, envContent);

console.log('✅ .env file updated successfully!');
console.log('');
console.log('Configuration:');
console.log('- Gmail: resortgorilla@gmail.com');
console.log('- Gmail App Password: wced ieag qmlp rhoc');
console.log('- Manager Login: resortgorilla@gmail.com');
console.log('- Manager Password: Resort@!123');
console.log('');
console.log('Please restart the server for changes to take effect.');
