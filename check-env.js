import fs from 'fs';
import path from 'path';

const envPath = path.join(process.cwd(), '.env');
const envContent = fs.readFileSync(envPath, 'utf-8');

console.log('Current .env configuration:');
console.log('========================');
console.log(envContent);
console.log('========================');

const lines = envContent.split('\n');
const managerEmail = lines.find(l => l.startsWith('MANAGER_LOGIN_EMAIL='));
const managerHash = lines.find(l => l.startsWith('MANAGER_PASSWORD_HASH='));
const managerSalt = lines.find(l => l.startsWith('MANAGER_PASSWORD_SALT='));

console.log('\nKey values:');
console.log('MANAGER_LOGIN_EMAIL:', managerEmail?.split('=')[1]);
console.log('MANAGER_PASSWORD_HASH:', managerHash?.split('=')[1]?.substring(0, 20) + '...');
console.log('MANAGER_PASSWORD_SALT:', managerSalt?.split('=')[1]?.substring(0, 20) + '...');
