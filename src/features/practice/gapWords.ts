import type { TFunction } from 'i18next';
import type { ClockUnit } from '@/domain/practice';

// How far a result is from the goal, in words: "a minute and 40 seconds faster", "3 reps more".
// Shared by the log screen (#69) and home's record card (demo 5).
export function gapWords(
  gap: number,
  options: { clockUnit: ClockUnit | null; lower: boolean; unitName: string; language: string },
  t: TFunction,
) {
  const { clockUnit, lower, unitName, language } = options;
  if (clockUnit) {
    const seconds = Math.round(
      clockUnit === 'seconds' ? gap : clockUnit === 'minutes' ? gap * 60 : gap * 3600,
    );
    const parts = [
      [Math.floor(seconds / 3600), 'hours'],
      [Math.floor((seconds % 3600) / 60), 'minutes'],
      [seconds % 60, 'seconds'],
    ] as const;
    const amount = parts
      .filter(([count]) => count > 0)
      .map(([count, part]) => t(`log.parts.${part}`, { count }))
      .join(t('log.parts.and'));
    return lower ? t('log.gap.faster', { amount }) : t('log.gap.more', { amount });
  }
  const amount =
    `${new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(gap)} ${unitName}`.trim();
  return lower ? t('log.gap.faster', { amount }) : t('log.gap.more', { amount });
}
