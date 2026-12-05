import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import LandingPage from '@/components/LandingPage';
import { useAppStore } from '@/lib/store';

describe('LandingPage', () => {
  beforeEach(() => {
    useAppStore.setState({ view: 'home', chatOpen: false });
  });

  it('opens the live demo chat from the hero', () => {
    render(<LandingPage />);

    fireEvent.click(screen.getByRole('button', { name: 'See Live Demo' }));

    expect(useAppStore.getState().chatOpen).toBe(true);
  });

  it('clarifies phone support availability and labels the hero scenario as illustrative', () => {
    render(<LandingPage />);

    expect(screen.getByText(/answer website chats/)).toBeTruthy();
    expect(screen.getByText(/Phone support can be connected when you’re ready/)).toBeTruthy();
    expect(screen.getByText('Illustrative demo: sample business details, pricing, availability, and results.')).toBeTruthy();
    expect(screen.getByText('Sample leads this week')).toBeTruthy();
  });

  it('does not present unverified plan exclusions as facts', () => {
    render(<LandingPage />);
    const row = screen.getByRole('row', { name: /appointment request capture/i });
    expect(within(row).getByText('Not specified')).toBeInTheDocument();
  });
});
