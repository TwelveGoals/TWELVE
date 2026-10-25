import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { paths } from './paths';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('routes', () => {
  it.each([
    [paths.home, 'Home'],
    [paths.journey, 'Journey'],
    [paths.milestones, 'Milestones'],
    [paths.profile, 'Profile'],
    [paths.settings, 'Settings'],
    [paths.logPractice, 'Log practice'],
  ])('renders %s with its page title', (path, title) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown paths', () => {
    renderAt('/nope');
    expect(screen.getByTestId('not-found')).toBeInTheDocument();
  });
});

describe('app shell', () => {
  it('has a sidebar and a bottom bar, each with the four main destinations', () => {
    renderAt(paths.home);
    const navs = screen.getAllByRole('navigation', { name: 'Main navigation' });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      for (const name of ['Home', 'Journey', 'Milestones', 'Profile']) {
        expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
      }
    }
  });

  it('offers "log practice" in both the sidebar and the bottom bar', () => {
    renderAt(paths.home);
    const links = screen.getAllByRole('link', { name: 'Log practice' });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute('href', paths.logPractice);
  });

  it('marks only the current destination as the current page', () => {
    renderAt(paths.journey);
    const [sidebar] = screen.getAllByRole('navigation', { name: 'Main navigation' });
    expect(within(sidebar!).getByRole('link', { name: 'Journey' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(sidebar!).getByRole('link', { name: 'Home' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('reaches settings from the profile page, for mobile where the sidebar is hidden', () => {
    renderAt(paths.profile);
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      paths.settings,
    );
  });

  it('keeps the language switch in settings', () => {
    renderAt(paths.settings);
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  });
});
