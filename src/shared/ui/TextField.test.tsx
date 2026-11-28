import { fireEvent, render, screen } from '@testing-library/react';
import { TextField } from './TextField';

describe('text field', () => {
  it('shows and hides a password, and says so to screen readers', () => {
    render(<TextField label="Password" type="password" defaultValue="secret12" />);
    const field = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(field).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);
    expect(field).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(field).toHaveValue('secret12');

    fireEvent.click(toggle);
    expect(field).toHaveAttribute('type', 'password');
  });

  it('keeps the button at the end of a left-to-right field in Hebrew', () => {
    render(<TextField label="Password" type="password" dir="ltr" />);
    expect(screen.getByRole('button', { name: 'Show password' }).parentElement).toHaveAttribute(
      'dir',
      'ltr',
    );
  });

  it('has no button for other fields', () => {
    render(<TextField label="Email" type="email" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
