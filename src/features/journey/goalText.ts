import type { TFunction } from 'i18next';
import type { GoalFields, Skill, Unit } from './journeySetup';

// A skill's default goal in words, such as "Time to finish · under 25 minutes" (mockup 4).
export function defaultGoalText(skill: Skill, units: Unit[], t: TFunction, language: string) {
  const metric = skill.default_metric_type;
  if (!metric) return t('goal.chooseLater');
  if (metric === 'done') return t('goal.metrics.done');

  const unit = units.find((u) => u.id === skill.default_unit_id);
  const value = new Intl.NumberFormat(language).format(skill.default_target ?? 0);
  const unitName = unit ? (language === 'he' ? unit.name_he : unit.name_en) : '';
  const target = unit?.lower_is_harder
    ? t('goal.under', { value, unit: unitName })
    : t('goal.atLeast', { value, unit: unitName });
  return t('goal.summary', { metric: t(`goal.metrics.${metric}` as 'goal.metrics.time'), target });
}

// A bilingual database name, falling back to the other language for a user's suggestion.
export function localName(
  row: { name_he: string | null; name_en: string | null },
  language: string,
) {
  return (language === 'he' ? (row.name_he ?? row.name_en) : (row.name_en ?? row.name_he)) ?? '';
}

// The whole goal as one sentence (mockup 5): the challenge, the number and every condition, such
// as "Hold a handstand · at least 30 seconds · in one go".
export function goalSentence(
  challenge: string,
  goal: GoalFields,
  units: Unit[],
  t: TFunction,
  language: string,
) {
  const parts = [challenge];
  if (goal.metricType && goal.metricType !== 'done' && goal.target && goal.target > 0) {
    const unit = units.find((u) => u.id === goal.unitId);
    const value = new Intl.NumberFormat(language).format(goal.target);
    const unitName = unit ? (language === 'he' ? unit.name_he : unit.name_en) : '';
    parts.push(
      unit?.lower_is_harder
        ? t('goal.under', { value, unit: unitName })
        : t('goal.atLeast', { value, unit: unitName }),
    );
  }
  for (const code of goal.conditions) {
    parts.push(
      code === 'audience'
        ? t('goal.inSentence.audience', { count: goal.audienceSize ?? 0 })
        : t(`goal.inSentence.${code}` as 'goal.inSentence.one_go'),
    );
  }
  return parts.filter(Boolean).join(' · ');
}
