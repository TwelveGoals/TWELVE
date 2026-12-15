// Pure helpers for the translation parity check (used by check-i18n.ts and its tests).

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export interface ParityProblem {
  key: string;
  problem: string;
}

export function flatten(value: Json, prefix = '', out: Map<string, Json> = new Map()) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out.set(prefix, value);
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1] ?? '').sort();
}

// Every key must exist in every language, be a non-empty string, and use the same {{placeholders}}.
export function checkParity(locales: Record<string, Json>): ParityProblem[] {
  const flat = Object.fromEntries(
    Object.entries(locales).map(([lang, json]) => [lang, flatten(json)] as const),
  );
  const langs = Object.keys(flat);
  const allKeys = new Set(langs.flatMap((lang) => [...(flat[lang]?.keys() ?? [])]));
  const problems: ParityProblem[] = [];

  for (const key of [...allKeys].sort()) {
    const values = langs.map((lang) => [lang, flat[lang]?.get(key)] as const);

    for (const [lang, value] of values) {
      if (value === undefined) problems.push({ key, problem: `missing in ${lang}` });
      else if (typeof value !== 'string')
        problems.push({ key, problem: `not a string in ${lang}` });
      else if (value.trim() === '') problems.push({ key, problem: `empty in ${lang}` });
    }

    const strings = values.filter(
      (entry): entry is readonly [string, string] => typeof entry[1] === 'string',
    );
    const [first, ...rest] = strings;
    if (first) {
      const expected = placeholders(first[1]).join(',');
      for (const [lang, value] of rest) {
        if (placeholders(value).join(',') !== expected) {
          problems.push({ key, problem: `placeholders differ between ${first[0]} and ${lang}` });
        }
      }
    }
  }
  return problems;
}

// Hebrew forms of address (#95): an override file holds only the sentences that change for
// feminine or masculine. Each must replace a key that exists in the base file, keep its
// placeholders, and be a non-empty string; anything missing falls back to the neutral base.
export function checkOverrides(name: string, base: Json, overrides: Json): ParityProblem[] {
  const flatBase = flatten(base);
  const problems: ParityProblem[] = [];
  for (const [key, value] of flatten(overrides)) {
    const original = flatBase.get(key);
    if (original === undefined) problems.push({ key, problem: `${name} has a key not in he` });
    else if (typeof value !== 'string' || value.trim() === '')
      problems.push({ key, problem: `empty or not a string in ${name}` });
    else if (
      typeof original === 'string' &&
      placeholders(original).join(',') !== placeholders(value).join(',')
    )
      problems.push({ key, problem: `placeholders differ between he and ${name}` });
  }
  return problems;
}
