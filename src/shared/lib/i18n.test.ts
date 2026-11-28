import i18n, { directionOf, isLanguage, setLanguage } from './i18n';

describe('i18n', () => {
  afterEach(async () => {
    await setLanguage('en');
  });

  it('switches the document to RTL for Hebrew and back to LTR for English', async () => {
    await setLanguage('he');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('he');
    expect(i18n.t('notFound.title')).toBe('הדף לא נמצא');

    await setLanguage('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(i18n.t('notFound.title')).toBe('Page not found');
  });

  it('recognizes only supported languages', () => {
    expect(isLanguage('he')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });

  it('maps languages to text direction', () => {
    expect(directionOf('he')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
  });
});

// Hebrew has a form of its own for two (i18next "_two"). Without it, "2" falls back to English
// ("עוד 2 more sessions", found by Miri on 19.11).
it('gives Hebrew a form for two wherever it has a form for one', async () => {
  const he = (await import('@/locales/he.json')).default as Record<string, unknown>;
  const missing: string[] = [];
  (function walk(node: Record<string, unknown>, path: string) {
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object')
        walk(value as Record<string, unknown>, `${path}${key}.`);
      else if (key.endsWith('_one') && !(`${key.slice(0, -4)}_two` in node))
        missing.push(path + key);
    }
  })(he, '');
  expect(missing).toEqual([]);
});
