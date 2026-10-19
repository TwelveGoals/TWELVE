// Fails (exit code 1) when en.json and he.json are not identical in keys and placeholders.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkParity } from './i18n-parity.ts';

const dir = join(import.meta.dirname, '..', 'src', 'locales');
const locales = Object.fromEntries(
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [
      file.replace(/\.json$/, ''),
      JSON.parse(readFileSync(join(dir, file), 'utf8')),
    ]),
);

const problems = checkParity(locales);
if (problems.length > 0) {
  console.error(`Translation check failed (${problems.length}):`);
  for (const { key, problem } of problems) console.error(`  ${key}: ${problem}`);
  process.exit(1);
}
console.log(`Translations OK: ${Object.keys(locales).join(', ')}`);
