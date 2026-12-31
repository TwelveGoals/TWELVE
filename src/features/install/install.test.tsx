import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/shared/lib/i18n';
import { InstallOffer } from './InstallSheet';
import { listenForInstall } from './install';

// The install screen reads the push helpers, which load the client; nothing here talks to it.
vi.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

// The install screen (31.12): once by itself on a phone in the browser, Android's own dialog when the
// browser offers it, the three steps otherwise.

const originalMatchMedia = window.matchMedia;
function device({ touch, standalone = false }: { touch: boolean; standalone?: boolean }) {
  window.matchMedia = vi.fn((query: string) => ({
    matches:
      (touch && query.includes('pointer: coarse')) ||
      (standalone && query.includes('standalone')) ||
      query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

listenForInstall();

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  window.matchMedia = originalMatchMedia;
  await i18n.changeLanguage('en');
});

describe('install screen', () => {
  it('opens by itself on a phone in the browser, and only once', () => {
    device({ touch: true });
    const { unmount } = render(<InstallOffer />);
    expect(
      screen.getByRole('dialog', { name: 'Put Twelve on your home screen' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    render(<InstallOffer />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not open on a computer, or once installed', () => {
    device({ touch: false });
    const { unmount } = render(<InstallOffer />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    device({ touch: true, standalone: true });
    render(<InstallOffer />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the three steps when the browser has no install dialog', () => {
    device({ touch: true });
    render(<InstallOffer />);
    fireEvent.click(screen.getByRole('button', { name: 'How do I install it?' }));
    expect(screen.getByRole('heading', { name: '3 quick steps' })).toBeInTheDocument();
    expect(screen.getByText('Choose "Install app" or "Add to Home screen"')).toBeInTheDocument();
  });

  it("opens Android's own dialog when the browser offers it", async () => {
    device({ touch: true });
    const prompt = vi.fn(() => Promise.resolve());
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    render(<InstallOffer />);
    fireEvent.click(screen.getByRole('button', { name: 'Install now' }));
    expect(prompt).toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('is in Hebrew too', async () => {
    await i18n.changeLanguage('he');
    device({ touch: true });
    render(<InstallOffer />);
    expect(screen.getByRole('dialog', { name: 'שמים את Twelve במסך הבית' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'אולי אחר כך' })).toBeInTheDocument();
  });
});
