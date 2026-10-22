import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

describe('routes', () => {
  it('renders the home page at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: 'Twelve' })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown paths', () => {
    renderAt('/nope');
    expect(screen.getByTestId('not-found')).toBeInTheDocument();
  });
});
