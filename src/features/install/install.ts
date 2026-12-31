import { useSyncExternalStore } from 'react';
import { isAppleMobile, isStandalone } from '@/features/notifications/push';

// Installing Twelve on the home screen (31.12, Miri and Odelya, option 3 of the demo, lighter).
// The site is a web app (manifest, display: standalone); on a phone it is installed from the
// browser. Android's Chrome offers its own install dialog (beforeinstallprompt), which only fires
// once, early, so it is caught on start-up. On an iPhone there is no such dialog: the screen shows
// the three steps of Safari's share menu. Shown once by itself on a phone, then from home.

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const SEEN_KEY = 'twelve.installSeen';

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

// Called once from main.tsx, before the first render.
export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Our own screen asks instead of the browser's small bar.
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    markInstallSeen();
    notify();
  });
}

export type InstallPlatform = 'ios' | 'android';

export type InstallState = {
  // Already opened from the home screen, or installed during this visit.
  installed: boolean;
  // The browser's own dialog is ready (Android's Chrome).
  canPrompt: boolean;
  platform: InstallPlatform;
};

let snapshot: InstallState | null = null;

function read(): InstallState {
  const next: InstallState = {
    installed: installed || isStandalone(),
    canPrompt: deferred !== null,
    platform: isAppleMobile() ? 'ios' : 'android',
  };
  if (
    !snapshot ||
    snapshot.installed !== next.installed ||
    snapshot.canPrompt !== next.canPrompt ||
    snapshot.platform !== next.platform
  ) {
    snapshot = next;
  }
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstall() {
  return useSyncExternalStore(subscribe, read, read);
}

// Opens the browser's dialog. True when she installed.
export async function promptInstall() {
  const event = deferred;
  if (!event) return false;
  deferred = null;
  notify();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

// A phone or tablet: a touch screen as the main pointer. Computers are not asked by themselves.
export function isTouchDevice() {
  return window.matchMedia?.('(pointer: coarse)').matches === true;
}

export function installSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markInstallSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Private mode or blocked storage: she may be asked again on her next visit.
  }
}

// Whether to open the screen by itself: once, on a phone or tablet, in the browser.
export function shouldOfferInstall() {
  return isTouchDevice() && !isStandalone() && !installSeen();
}
