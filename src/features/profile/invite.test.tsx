import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InviteCard } from './InviteCard';

const original = { share: navigator.share, clipboard: navigator.clipboard };

function setNavigator(share: unknown, writeText?: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'clipboard', {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

afterEach(() => setNavigator(original.share, original.clipboard?.writeText));

describe('invite friends', () => {
  it('opens the share sheet with a line and the app’s address', async () => {
    const share = vi.fn(() => Promise.resolve());
    setNavigator(share);
    render(<InviteCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        title: 'Twelve',
        text: 'A new skill every month, for a whole year. Join me on Twelve:',
        url: window.location.origin,
      }),
    );
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument();
  });

  it('says nothing when the share sheet is closed', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setNavigator(() => Promise.reject(new DOMException('closed', 'AbortError')), writeText);
    render(<InviteCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement());
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link where there is no share sheet', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setNavigator(undefined, writeText);
    render(<InviteCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(window.location.origin);
  });

  it('shows the link to copy by hand when copying is refused', async () => {
    setNavigator(undefined, () => Promise.reject(new Error('denied')));
    render(<InviteCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Invite' }));
    expect(await screen.findByText(window.location.origin)).toBeInTheDocument();
  });
});
