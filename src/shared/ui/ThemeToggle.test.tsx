import { fireEvent, render, screen } from '@testing-library/react';
import { applyTheme, onThemeChange, readStoredTheme } from '@/shared/lib/theme';
import { ThemeChoice } from './ThemeChoice';
import { ThemeToggle } from './ThemeToggle';

afterEach(() => {
  applyTheme('system', 'profile');
  localStorage.clear();
});

describe('light and dark switch', () => {
  it('follows the system until the user switches', () => {
    render(<ThemeToggle />);
    // The test browser reports a light system.
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });

  it('switches to the other mode, remembers it, and can switch back', () => {
    const changes: string[] = [];
    const stop = onThemeChange((choice, source) => changes.push(`${choice} by ${source}`));
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(readStoredTheme()).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(changes).toEqual(['dark by user', 'light by user']);
    stop();
  });

  it('can follow the device again from settings', () => {
    render(<ThemeChoice />);
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Follow the device' }));
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(readStoredTheme()).toBe('system');
  });
});
