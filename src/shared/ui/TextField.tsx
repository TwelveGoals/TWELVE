import { useId, useState, type InputHTMLAttributes, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import styles from './TextField.module.css';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  // Already translated. Shown instead of the hint, and announced with the field.
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
};

export function TextField({ label, error, hint, id, type, ...input }: TextFieldProps) {
  const { t } = useTranslation();
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;
  // A password can be shown while typing (#91). The button keeps one name and says its state.
  const password = type === 'password';
  const [shown, setShown] = useState(false);

  const field = (
    <input
      id={inputId}
      className={styles.input}
      type={password && shown ? 'text' : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={note ? noteId : undefined}
      {...input}
    />
  );

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      {password ? (
        // The button follows the field's direction (a password is typed left to right in Hebrew too).
        <div className={styles.withButton} dir={input.dir}>
          {field}
          <button
            type="button"
            className={styles.reveal}
            aria-label={t('auth.showPassword')}
            aria-pressed={shown}
            aria-controls={inputId}
            onClick={() => setShown((value) => !value)}
          >
            <Icon name={shown ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      ) : (
        field
      )}
      {note && (
        <p id={noteId} className={error ? styles.error : styles.hint}>
          {note}
        </p>
      )}
    </div>
  );
}
