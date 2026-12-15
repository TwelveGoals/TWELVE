import { checkOverrides, checkParity } from './i18n-parity';

describe('checkParity', () => {
  it('passes when all languages match', () => {
    expect(
      checkParity({
        en: { a: { b: 'Hi {{name}}' } },
        he: { a: { b: 'היי {{name}}' } },
      }),
    ).toEqual([]);
  });

  it('reports missing, empty and non-string values', () => {
    const problems = checkParity({
      en: { a: 'A', b: 'B', c: 'C' },
      he: { a: 'א', b: '', c: 3 },
      fr: { a: 'A' },
    });
    expect(problems).toEqual(
      expect.arrayContaining([
        { key: 'b', problem: 'empty in he' },
        { key: 'c', problem: 'not a string in he' },
        { key: 'b', problem: 'missing in fr' },
      ]),
    );
  });

  it('reports different placeholders', () => {
    expect(checkParity({ en: { a: '{{count}} days' }, he: { a: '{{days}} ימים' } })).toEqual([
      { key: 'a', problem: 'placeholders differ between en and he' },
    ]);
  });
});

describe('checkOverrides (#95)', () => {
  const he = { home: { hi: 'שלום {{name}}', go: 'יוצאים לדרך' } };

  it('passes when every override replaces a Hebrew key with the same placeholders', () => {
    expect(checkOverrides('he.female.json', he, { home: { hi: 'שלום לך {{name}}' } })).toEqual([]);
  });

  it('reports a key that is not in he, an empty one, and different placeholders', () => {
    expect(
      checkOverrides('he.male.json', he, {
        home: { hi: 'שלום', go: ' ', extra: 'נוסף' },
      }),
    ).toEqual(
      expect.arrayContaining([
        { key: 'home.hi', problem: 'placeholders differ between he and he.male.json' },
        { key: 'home.go', problem: 'empty or not a string in he.male.json' },
        { key: 'home.extra', problem: 'he.male.json has a key not in he' },
      ]),
    );
  });
});
