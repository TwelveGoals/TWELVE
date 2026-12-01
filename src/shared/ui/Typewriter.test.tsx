import { act, render, screen } from '@testing-library/react';
import { CHAR_MS, Typewriter } from './Typewriter';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('typewriter', () => {
  it('types about 28 letters a second (#106)', () => {
    expect(CHAR_MS).toBe(35);
  });

  it('types the text out, one letter each step, then calls back once', () => {
    const onDone = vi.fn();
    const { container } = render(<Typewriter text="Twelve" onDone={onDone} />);
    const typed = () => container.querySelector('[aria-hidden="true"]')?.textContent ?? '';

    // Each letter schedules the next once it is on screen, so time moves a letter at a time.
    const step = (letters: number) => {
      for (let i = 0; i < letters; i++) act(() => vi.advanceTimersByTime(CHAR_MS));
    };
    expect(typed()).toBe('');
    step(3);
    expect(typed()).toBe('Twe');
    step(3);
    expect(screen.getByText('Twelve')).toBeInTheDocument();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
