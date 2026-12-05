import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PublicNav from '@/components/PublicNav';
import { useAppStore } from '@/lib/store';

describe('PublicNav', () => {
  beforeEach(() => {
    window.scrollTo = (() => undefined) as typeof window.scrollTo;
    window.history.pushState({}, '', '/');
    useAppStore.setState({ view: 'home', authMode: 'signup', user: null });
  });

  it('opens the sign-in form in sign-in mode', () => {
    render(<PublicNav />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(useAppStore.getState().view).toBe('auth');
    expect(useAppStore.getState().authMode).toBe('signin');
  });

  it('links to the company information hub', () => {
    render(<PublicNav />);
    const about = screen.getByRole('link', { name: 'About' });
    expect(about).toHaveAttribute('href', '/about');
    fireEvent.click(about);
    expect(useAppStore.getState().view).toBe('about');
    expect(window.location.pathname).toBe('/about');
  });
});
