import { useSyncExternalStore } from 'react';

// Light or dark (decision of 10.11). By default the app follows the system; the button at the top of
// every screen switches to the other mode, and the choice is kept in this browser and, when signed in,
// in the profile. "Follow the system" again comes with the settings screen.
// tokens.css reads it: no attribute on <html> = follow the system, data-theme = the user's choice.

export type ThemeChoice = 'system' | 'light' | 'dark';
// Who changed it: the user (saved to the profile) or the profile itself (nothing to save).
export type ThemeSource = 'user' | 'profile';

const STORAGE_KEY = 'twelve-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

type Listener = (choice: ThemeChoice, source: ThemeSource) => void;
const listeners = new Set<Listener>();
let current: ThemeChoice = 'system';

function isChoice(value: unknown): value is ThemeChoice {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function readStoredTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isChoice(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(choice: ThemeChoice, source: ThemeSource = 'user') {
  current = choice;
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.dataset.theme = choice;
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Private mode or blocked storage: the choice lasts for this visit.
  }
  for (const listener of listeners) listener(choice, source);
}

export function onThemeChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function systemPrefersDark() {
  return window.matchMedia?.(DARK_QUERY).matches ?? false;
}

// What is on screen now, whatever the choice.
export function effectiveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice;
  return systemPrefersDark() ? 'dark' : 'light';
}

function subscribe(onChange: () => void) {
  // Older browsers have no addEventListener on a media query; they just miss live system changes.
  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener?.('change', onChange);
  const unsubscribe = onThemeChange(onChange);
  return () => {
    media?.removeEventListener?.('change', onChange);
    unsubscribe();
  };
}

// The mode on screen, updated when the user switches it or the system changes.
export function useEffectiveTheme() {
  return useSyncExternalStore(subscribe, () => effectiveTheme(current));
}

export function themeChoice() {
  return current;
}

// The user's choice: light, dark, or follow the system.
export function useThemeChoice() {
  return useSyncExternalStore(onThemeChange, themeChoice);
}
