// Max Deutsch's Month to Master, one entry per month from November 2016 (DECISIONS.md section 5).
// Challenges checked against ChessBase, 18.11.2017. "11 of 12" is still to verify with Max.
// The text of each month is in the translations, under story.months.
export const STORY_START = { year: 2016, monthIndex: 10 } as const;

export const STORY_MONTHS = [
  { key: 'm1', achieved: true },
  { key: 'm2', achieved: true },
  { key: 'm3', achieved: true },
  { key: 'm4', achieved: true },
  { key: 'm5', achieved: true },
  { key: 'm6', achieved: true },
  { key: 'm7', achieved: true },
  { key: 'm8', achieved: true },
  { key: 'm9', achieved: true },
  { key: 'm10', achieved: true },
  { key: 'm11', achieved: true },
  { key: 'm12', achieved: false },
] as const;

export function storyMonthDate(index: number) {
  return new Date(STORY_START.year, STORY_START.monthIndex + index, 1);
}
