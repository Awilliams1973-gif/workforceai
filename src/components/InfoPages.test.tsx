import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import InfoPages from '@/components/InfoPages';
import PublicFooter from '@/components/PublicFooter';
import { useAppStore, viewFromPath } from '@/lib/store';

describe('info pages', () => {
  beforeEach(() => {
    window.scrollTo = (() => undefined) as typeof window.scrollTo;
    window.history.pushState({}, '', '/');
    useAppStore.setState({ view: 'home', chatOpen: false, authMode: 'signup' });
  });

  it('maps known paths to views and defaults to home', () => {
    expect(viewFromPath('/about')).toBe('about');
    expect(viewFromPath('/privacy')).toBe('privacy');
    expect(viewFromPath('/terms/')).toBe('terms');
    expect(viewFromPath('/refund')).toBe('refund');
    expect(viewFromPath('/contact')).toBe('contact');
    expect(viewFromPath('/')).toBe('home');
    expect(viewFromPath('/anything-else')).toBe('home');
  });

  it('footer links open the matching page and update the URL', () => {
    render(<PublicFooter />);

    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
    fireEvent.click(screen.getByRole('link', { name: 'About' }));
    expect(useAppStore.getState().view).toBe('about');
    expect(window.location.pathname).toBe('/about');

    fireEvent.click(screen.getByRole('link', { name: 'Privacy Policy' }));
    expect(useAppStore.getState().view).toBe('privacy');
    expect(window.location.pathname).toBe('/privacy');

    fireEvent.click(screen.getByRole('link', { name: 'Terms of Service' }));
    expect(window.location.pathname).toBe('/terms');

    fireEvent.click(screen.getByRole('link', { name: 'Refund Policy' }));
    expect(window.location.pathname).toBe('/refund');

    fireEvent.click(screen.getByRole('link', { name: 'Contact' }));
    expect(window.location.pathname).toBe('/contact');
  });

  it('opens the live demo chat from the footer', () => {
    render(<PublicFooter />);

    fireEvent.click(screen.getByRole('button', { name: 'Live Demo' }));

    expect(useAppStore.getState().chatOpen).toBe(true);
  });

  it('links to the official Facebook page without showing placeholder social buttons', () => {
    render(<PublicFooter />);

    expect(screen.getByRole('link', { name: 'WorkforceAI on Facebook' })).toHaveAttribute(
      'href',
      'https://www.facebook.com/profile.php?id=61596729778561',
    );
    expect(screen.getByRole('link', { name: 'WorkforceAI on Facebook' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'WorkforceAI on Facebook' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Scroll to how it works' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Scroll to AI employees' })).not.toBeInTheDocument();
  });

  it('returns the URL to the home path when leaving an info page', () => {
    useAppStore.getState().setView('privacy');
    useAppStore.getState().setView('home');
    expect(window.location.pathname).toBe('/');
  });

  it('renders each page with its heading', () => {
    const { rerender } = render(<InfoPages view="about" />);
    expect(screen.getByRole('heading', { level: 1, name: 'About WorkforceAI' })).toBeInTheDocument();
    expect(screen.getByText(/local service businesses respond to customers faster/i)).toBeInTheDocument();

    rerender(<InfoPages view="privacy" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();

    rerender(<InfoPages view="terms" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument();

    rerender(<InfoPages view="refund" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Refund Policy' })).toBeInTheDocument();

    rerender(<InfoPages view="contact" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'altwanwilliams22@gmail.com' }).length).toBeGreaterThan(0);
  });

  it.each([
    ['about', '/about', ['/contact', '/privacy', '/terms', '/refund']],
    ['contact', '/contact', ['/about', '/privacy', '/terms', '/refund']],
    ['privacy', '/privacy', ['/about', '/contact', '/terms', '/refund']],
    ['terms', '/terms', ['/about', '/contact', '/privacy', '/refund']],
    ['refund', '/refund', ['/about', '/contact', '/privacy', '/terms']],
  ] as const)('links %s to the other company information pages', (view, ownPath, expected) => {
    render(<InfoPages view={view} />);
    const links = within(screen.getByRole('complementary', { name: 'Related' })).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(expected);
    expect(links.every((link) => link.getAttribute('href') !== ownPath)).toBe(true);
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(breadcrumb.querySelector('[aria-current="page"]')).toHaveTextContent(screen.getByRole('heading', { level: 1 }).textContent ?? '');
  });
});
