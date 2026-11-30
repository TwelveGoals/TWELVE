import { type ClipboardEvent, type KeyboardEvent, useRef } from 'react';
import styles from './CodeInput.module.css';

const LENGTH = 6;

type CodeInputProps = {
  value: string;
  onChange: (code: string) => void;
  // Called once all six digits are in.
  onComplete: (code: string) => void;
  label: string;
  invalid?: boolean;
};

// Six boxes for the code in the sign-up email (#103, chosen by Miri on 29.11). The cursor moves on
// by itself, Backspace goes back, a pasted code fills every box, and the phone can offer the code
// from the email (autocomplete "one-time-code" on the first box). Digits read left to right in
// both languages.
export function CodeInput({ value, onChange, onComplete, label, invalid }: CodeInputProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '');

  function set(next: string) {
    const code = next.replace(/\D/g, '').slice(0, LENGTH);
    onChange(code);
    if (code.length === LENGTH) onComplete(code);
    boxes.current[Math.min(code.length, LENGTH - 1)]?.focus();
  }

  function onInput(index: number, typed: string) {
    const digit = typed.replace(/\D/g, '');
    if (!digit) return;
    // Several digits at once (the phone's suggestion): they fill from this box on.
    set(value.slice(0, index) + digit);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Backspace') return;
    event.preventDefault();
    set(value.slice(0, digits[index] ? index : Math.max(0, index - 1)));
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    set(event.clipboardData.getData('text'));
  }

  return (
    <div className={styles.boxes} role="group" aria-label={label}>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          className={digit ? `${styles.box} ${styles.filled}` : styles.box}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={i === 0 ? LENGTH : 1}
          value={digit}
          aria-label={`${label} ${i + 1}`}
          aria-invalid={invalid || undefined}
          onChange={(event) => onInput(i, event.target.value)}
          onKeyDown={(event) => onKeyDown(i, event)}
          onPaste={onPaste}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
}
