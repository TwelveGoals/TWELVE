import { challengeIn } from './goalText';
import type { Skill } from './journeySetup';

const running = {
  id: 's-running',
  name_he: 'ריצה',
  name_en: 'Running',
  description_he: 'ריצת 5 ק״מ',
  description_en: 'Run 5 km',
} as Skill;

describe('challengeIn (option C, 19.11)', () => {
  it('uses the library wording when the user kept it', () => {
    expect(challengeIn(null, running, 'en')).toEqual({ title: 'Run 5 km', own: null });
    expect(challengeIn(null, running, 'he')).toEqual({ title: 'ריצת 5 ק״מ', own: null });
  });

  it('shows her own words as the title in their own language', () => {
    expect(challengeIn('ריצה עם הכלב', running, 'he')).toEqual({
      title: 'ריצה עם הכלב',
      own: null,
    });
    expect(challengeIn('Run with the dog', running, 'en')).toEqual({
      title: 'Run with the dog',
      own: null,
    });
  });

  it('in the other language: the library wording, with her words kept as written', () => {
    expect(challengeIn('ריצה עם הכלב', running, 'en')).toEqual({
      title: 'Run 5 km',
      own: 'ריצה עם הכלב',
    });
  });

  it('keeps her words as the title when there is no library wording', () => {
    expect(challengeIn('ריצה עם הכלב', undefined, 'en')).toEqual({
      title: 'ריצה עם הכלב',
      own: null,
    });
  });
});
