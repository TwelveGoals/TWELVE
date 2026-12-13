// Fails (exit code 1) when en.json and he.json are not identical in keys and placeholders.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkOverrides, checkParity } from './i18n-parity.ts';

const dir = join(import.meta.dirname, '..', 'src', 'locales');
const locales = Object.fromEntries(
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [
      file.replace(/\.json$/, ''),
      JSON.parse(readFileSync(join(dir, file), 'utf8')),
    ]),
);

// Hebrew forms of address (#95): feminine and masculine overrides of he.json.
const genderDir = join(dir, 'gender');
const overrides = readdirSync(genderDir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => [file, JSON.parse(readFileSync(join(genderDir, file), 'utf8'))] as const);

const problems = [
  ...checkParity(locales),
  ...overrides.flatMap(([file, json]) => checkOverrides(file, locales.he, json)),
];
if (problems.length > 0) {
  console.error(`Translation check failed (${problems.length}):`);
  for (const { key, problem } of problems) console.error(`  ${key}: ${problem}`);
  process.exit(1);
}
console.log(`Translations OK: ${Object.keys(locales).join(', ')}`);
