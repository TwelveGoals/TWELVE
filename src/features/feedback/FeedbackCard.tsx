import { type FormEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lastScreen } from '@/shared/lib/lastScreen';
import {
  FEEDBACK_KINDS,
  FEEDBACK_MAX,
  type FeedbackError,
  type FeedbackKind,
  sendFeedback,
} from './feedback';
import styles from './FeedbackCard.module.css';

// In settings (#91, decision of 23.11): what kind of note, the note, send. The screen the user came
// from and the language go with it. After sending, a thank-you and a way to write another.
export function FeedbackCard() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<FeedbackError | 'empty' | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!message.trim()) {
      setProblem('empty');
      return;
    }
    setSending(true);
    const error = await sendFeedback({
      kind,
      message,
      route: lastScreen(),
      language: i18n.language === 'he' ? 'he' : 'en',
    });
    setSending(false);
    setProblem(error);
    if (!error) {
      setSent(true);
      setMessage('');
    }
  };

  return (
    <section className={styles.card} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.title}>
        {t('feedback.title')}
      </h2>
      {sent ? (
        <div className={styles.thanks} role="status">
          <p>{t('feedback.thanks')}</p>
          <button type="button" className={styles.secondary} onClick={() => setSent(false)}>
            {t('feedback.another')}
          </button>
        </div>
      ) : (
        <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
          <p className={styles.intro}>{t('feedback.intro')}</p>
          <div className={styles.kinds} role="group" aria-label={t('feedback.kindLabel')}>
            {FEEDBACK_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className={styles.chip}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {t(`feedback.kinds.${k}`)}
              </button>
            ))}
          </div>
          <label htmlFor={`${id}-message`} className={styles.label}>
            {t(`feedback.messageLabel.${kind}`)}
          </label>
          <textarea
            id={`${id}-message`}
            className={styles.message}
            dir="auto"
            rows={5}
            maxLength={FEEDBACK_MAX}
            value={message}
            aria-invalid={problem === 'empty' || undefined}
            aria-describedby={`${id}-count${problem ? ` ${id}-problem` : ''}`}
            onChange={(event) => {
              setMessage(event.target.value);
              if (problem === 'empty') setProblem(null);
            }}
          />
          <p id={`${id}-count`} className={styles.count}>
            <span className="num">
              {t('feedback.count', { count: message.length, max: FEEDBACK_MAX })}
            </span>
          </p>
          {problem && (
            <p id={`${id}-problem`} role="alert" className={styles.error}>
              {t(`feedback.errors.${problem}`)}
            </p>
          )}
          <button type="submit" className={styles.send} aria-busy={sending || undefined}>
            {sending ? t('auth.submitting') : t('feedback.send')}
          </button>
        </form>
      )}
    </section>
  );
}
