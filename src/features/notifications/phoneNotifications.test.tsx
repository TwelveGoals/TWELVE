import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/shared/lib/i18n';
import type * as Push from './push';
import type { PushKind, PushState } from './push';
import { PhoneNotifications } from './PhoneNotifications';
import { PushPrompt } from './PushPrompt';

// Phone notifications (#73): the settings switch and the offer after "goal confirmed".

let state: PushState;
const saved: PushKind[][] = [];

// The real ./push is spread in below; it imports the Supabase client, which needs env values CI
// does not have.
vi.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

vi.mock('./push', async (original) => ({
  ...(await original<typeof Push>()),
  pushState: () => Promise.resolve(state),
  turnOnPush: () => Promise.resolve((state = 'on')),
  turnOffPush: () => Promise.resolve((state = 'off')),
  savePushKinds: (_userId: string, kinds: PushKind[]) => {
    saved.push(kinds);
    return Promise.resolve();
  },
}));

function renderSwitch(kinds: PushKind[] = ['reminders'], isAdmin = false) {
  const onSaved = vi.fn();
  render(
    <PhoneNotifications
      userId="u-1"
      kinds={kinds}
      isAdmin={isAdmin}
      onKinds={() => undefined}
      onSaved={onSaved}
      onFailed={() => undefined}
    />,
  );
  return onSaved;
}

beforeEach(async () => {
  state = 'off';
  saved.length = 0;
  await i18n.changeLanguage('en');
});

describe('the settings switch (#73)', () => {
  it('turns this device on, then shows which kinds come to it', async () => {
    const onSaved = renderSwitch();
    const toggle = await screen.findByRole('switch', { name: /Notifications on this device/ });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(await screen.findByRole('group', { name: 'What comes to this device' })).toBeVisible();
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(onSaved).toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: /Reminders/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Weekly check-in/ })).not.toBeChecked();
    // Skill suggestions are only for admins.
    expect(screen.queryByRole('checkbox', { name: /Skill suggestions/ })).toBeNull();
  });

  it('saves the kinds chosen', async () => {
    state = 'on';
    renderSwitch(['reminders'], true);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Skill suggestions/ }));
    expect(saved).toEqual([['reminders', 'admin']]);
  });

  it('stays active and says why when the browser blocks it', async () => {
    state = 'blocked';
    renderSwitch();
    const toggle = await screen.findByRole('switch');
    expect(toggle).not.toBeDisabled();
    expect(toggle).toHaveAccessibleDescription(/blocked in this browser/);
  });

  it('on an iPhone, explains adding Twelve to the home screen', async () => {
    state = 'install';
    renderSwitch();
    expect(await screen.findByText('Choose "Add to Home Screen".')).toBeVisible();
  });
});

describe('the offer after "goal confirmed" (#73)', () => {
  it('offers reminders once and confirms', async () => {
    render(<PushPrompt />);
    fireEvent.click(await screen.findByRole('button', { name: 'Yes, remind me' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Reminders will come to this device',
    );
  });

  it('can wait for later', async () => {
    render(<PushPrompt />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('heading', { name: 'A reminder on your phone?' })).toBeNull();
  });

  it('offers nothing where it is already on or cannot work', async () => {
    for (const found of ['on', 'blocked', 'unavailable'] as const) {
      state = found;
      const { container, unmount } = render(<PushPrompt />);
      await Promise.resolve();
      await Promise.resolve();
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});
