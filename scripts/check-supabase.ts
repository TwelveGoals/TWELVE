// Checks that .env.local points at a reachable Supabase project with a valid publishable key.
// Run with: npm run supabase:check
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const envPath = join(import.meta.dirname, '..', '.env.local');
let text = '';
try {
  text = readFileSync(envPath, 'utf8');
} catch {
  console.error('No .env.local found. Copy .env.example to .env.local first.');
  process.exit(1);
}

const env = Object.fromEntries(
  text
    .split(/\r?\n/)
    .filter((line) => line.includes('=') && !line.trimStart().startsWith('#'))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
);

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error('VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is empty in .env.local.');
  process.exit(1);
}

const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
if (!res.ok) {
  console.error(`Supabase answered ${res.status}. Check the URL and the publishable key.`);
  process.exit(1);
}
const settings = (await res.json()) as { mailer_autoconfirm?: boolean };
console.log(`Connected to ${new URL(url).hostname}`);
console.log(
  `Email confirmation required: ${settings.mailer_autoconfirm === false ? 'yes' : 'NO (turn on Confirm email)'}`,
);
