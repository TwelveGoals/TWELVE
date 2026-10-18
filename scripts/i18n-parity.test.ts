import { checkParity } from './i18n-parity';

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
