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
