import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { rememberScreen } from '@/shared/lib/lastScreen';
import { FeedbackCard } from './FeedbackCard';

const inserts: unknown[] = [];
let result: { error: { message: string } | null } = { error: null };

vi.mock('@/shared/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: (values: unknown) => {
        inserts.push(values);
        return Promise.resolve(result);
      },
    })),
  },
}));

beforeEach(() => {
  inserts.length = 0;
  result = { error: null };
});

describe('feedback to the developers', () => {
  it('sends the kind, the note, the screen the user came from and the language', async () => {
    rememberScreen('/journey');
    rememberScreen('/settings');
    render(<FeedbackCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Something broke' }));
    expect(screen.getByRole('button', { name: 'Something broke' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.change(screen.getByLabelText('What happened, and what did you expect?'), {
      target: { value: '  The ring is upside down  ' },
    });
    expect(screen.getByText('27 / 1000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Thank you. Your note reached the team.')).toBeInTheDocument();
    expect(inserts).toEqual([
      { kind: 'bug', message: 'The ring is upside down', route: '/journey', language: 'en' },
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Write another' }));
    expect(screen.getByLabelText('What happened, and what did you expect?')).toHaveValue('');
  });

  it('asks for a few words before sending an empty note', () => {
    render(<FeedbackCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write a few words first.');
    expect(screen.getByLabelText('What would make Twelve better?')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(inserts).toEqual([]);
  });

  it('says when the day’s 5 notes are used, and keeps the note', async () => {
    result = { error: { message: 'Too much feedback today' } };
    render(<FeedbackCard />);
    fireEvent.change(screen.getByLabelText('What would make Twelve better?'), {
      target: { value: 'A sixth idea' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'You have sent 5 notes today. You can send more tomorrow.',
      ),
    );
    expect(screen.getByLabelText('What would make Twelve better?')).toHaveValue('A sixth idea');
  });
});
