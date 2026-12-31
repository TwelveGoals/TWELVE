import { supabase } from '@/shared/lib/supabase';

// Phone notifications (#73, decisions of 16.11 and 20.12): Web Push of our own. The bell always gets
// every notification; a device also gets them once the user allowed it here, for the kinds she chose
// (profiles.push_types). Each device that allowed it is one row (push_subscriptions); the database
// sends through the Edge Function push. The service worker (public/sw.js) only shows them and opens
// the app on a tap.

export const PUSH_KINDS = ['reminders', 'checkin', 'summary', 'admin'] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

// unavailable: this browser cannot (or the app has no public key here).
// install: an iPhone or iPad, where it works only from the home screen (iOS 16.4 and up).
// blocked: the user refused it in the browser; only the browser's settings can undo that.
export type PushState = 'unavailable' | 'install' | 'blocked' | 'off' | 'on';

const WORKER = '/sw.js';

function publicKey() {
  return import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? '';
}

export function isAppleMobile(nav: Navigator = navigator) {
  // iPadOS presents itself as a Mac, but with touch.
  return (
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (nav.userAgent.includes('Macintosh') && nav.maxTouchPoints > 1)
  );
}

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration(WORKER);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function pushState(): Promise<PushState> {
  if (isAppleMobile() && !isStandalone()) return 'install';
  if (!isSupported() || !publicKey()) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  return (await currentSubscription()) ? 'on' : 'off';
}

// The public key, from base64url to the bytes the browser wants.
export function keyBytes(base64url: string) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

// Called straight from a tap: the browser asks for permission only then.
export async function turnOnPush(): Promise<PushState> {
  const state = await pushState();
  if (state === 'install' || state === 'unavailable' || state === 'blocked') return state;
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'blocked';
  if (permission !== 'granted') return 'off';

  // Subscribe on the registration `ready` gives: it has an active worker. The one `register`
  // returns may still be installing on the first visit, and subscribing there fails, so the
  // first tap did nothing (found in the pre-launch check, 30.12).
  await navigator.serviceWorker.register(WORKER);
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey()),
    }));
  const { endpoint, keys } = subscription.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    sub_endpoint: endpoint ?? '',
    sub_p256dh: keys?.p256dh ?? '',
    sub_auth: keys?.auth ?? '',
  });
  if (error) throw error;
  return 'on';
}

// This device stops getting them. Also on sign-out, so the next person on it gets nothing of hers.
export async function turnOffPush(): Promise<PushState> {
  if (!isSupported()) return pushState();
  const subscription = await currentSubscription();
  if (subscription) {
    const { error } = await supabase
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', subscription.endpoint);
    if (error) throw error;
    await subscription.unsubscribe();
  }
  return pushState();
}

export async function savePushKinds(userId: string, kinds: PushKind[]) {
  const { error } = await supabase.from('profiles').update({ push_types: kinds }).eq('id', userId);
  if (error) throw error;
}
