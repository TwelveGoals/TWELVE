import { isAppleMobile, keyBytes, pushState, turnOffPush, turnOnPush } from './push';

// Phone notifications (#73): where a device stands, turning it on and off.

const rpc = vi.fn();
const removed: string[] = [];

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    from: () => ({
      delete: () => ({
        eq: (_column: string, endpoint: string) => {
          removed.push(endpoint);
          return Promise.resolve({ error: null });
        },
      }),
    }),
  },
}));

type Fake = { permission: NotificationPermission; subscribed: boolean; asked: number };
let fake: Fake;

const subscription = () => ({
  endpoint: 'https://push.example/device',
  toJSON: () => ({ endpoint: 'https://push.example/device', keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: () => {
    fake.subscribed = false;
    return Promise.resolve(true);
  },
});

const pushManager = {
  getSubscription: () => Promise.resolve(fake.subscribed ? subscription() : null),
  subscribe: () => {
    fake.subscribed = true;
    return Promise.resolve(subscription());
  },
};

function install({ userAgent = 'Mozilla/5.0 (Linux; Android 14) Chrome/131' } = {}) {
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'BAAA');
  vi.stubGlobal('PushManager', function PushManager() {});
  vi.stubGlobal('Notification', {
    get permission() {
      return fake.permission;
    },
    requestPermission: () => {
      fake.asked += 1;
      if (fake.permission === 'default') fake.permission = 'granted';
      return Promise.resolve(fake.permission);
    },
  });
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: () => Promise.resolve({ pushManager }),
      register: () => Promise.resolve({ pushManager }),
      ready: Promise.resolve({ pushManager }),
    },
  });
}

beforeEach(() => {
  fake = { permission: 'default', subscribed: false, asked: 0 };
  rpc.mockReset().mockResolvedValue({ error: null });
  removed.length = 0;
  install();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  // Back to jsdom's own.
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  Object.defineProperty(navigator, 'userAgent', { value: 'jsdom', configurable: true });
});

describe('phone notifications on a device (#73)', () => {
  it('is off until the user allows it, then saves the device', async () => {
    expect(await pushState()).toBe('off');
    expect(await turnOnPush()).toBe('on');
    expect(fake.asked).toBe(1);
    expect(rpc).toHaveBeenCalledWith('save_push_subscription', {
      sub_endpoint: 'https://push.example/device',
      sub_p256dh: 'p',
      sub_auth: 'a',
    });
    expect(await pushState()).toBe('on');
  });

  it('on the first visit, subscribes on the active worker, not the one still installing', async () => {
    // What `register` returns has no active worker yet; subscribing on it fails (30.12).
    const installing = {
      pushManager: {
        ...pushManager,
        subscribe: () => Promise.reject(new Error('no active worker')),
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: () => Promise.resolve(undefined),
        register: () => Promise.resolve(installing),
        ready: Promise.resolve({ pushManager }),
      },
    });
    expect(await turnOnPush()).toBe('on');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('turning off forgets the device here and in the database', async () => {
    await turnOnPush();
    expect(await turnOffPush()).toBe('off');
    expect(removed).toEqual(['https://push.example/device']);
  });

  it('says when the user refused it, without asking again', async () => {
    fake.permission = 'denied';
    expect(await pushState()).toBe('blocked');
    expect(await turnOnPush()).toBe('blocked');
    expect(fake.asked).toBe(0);
  });

  it('on an iPhone outside the home screen, explains adding it first', async () => {
    install({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1' });
    expect(isAppleMobile()).toBe(true);
    expect(await pushState()).toBe('install');
    expect(await turnOnPush()).toBe('install');
  });

  it('without a public key here, the device cannot get them', async () => {
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', '');
    expect(await pushState()).toBe('unavailable');
  });

  it('turns the public key into bytes', () => {
    expect(Array.from(keyBytes('AQID_-8'))).toEqual([1, 2, 3, 255, 239]);
  });
});
