import { supabase } from '@/shared/lib/supabase';

// Feedback to the developers (#91): a bug, an idea or something else, up to 1000 characters,
// 5 a day. The database keeps the limit; only admins read it.
export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_MAX = 1000;

export type FeedbackError = 'tooMany' | 'failed';

export async function sendFeedback(input: {
  kind: FeedbackKind;
  message: string;
  route: string | null;
  language: 'he' | 'en';
}): Promise<FeedbackError | null> {
  const { error } = await supabase.from('feedback').insert({
    kind: input.kind,
    message: input.message.trim(),
    route: input.route?.slice(0, 200) ?? null,
    language: input.language,
  });
  if (!error) return null;
  return error.message.includes('Too much feedback') ? 'tooMany' : 'failed';
}
