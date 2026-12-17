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

  it('uses WebApplication structured data rather than Merchant Product offers', () => {
    const { container } = render(<LandingPage />);
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    const data = JSON.parse(scripts[0].textContent || '{}');
    const graph = data['@graph'] as Array<Record<string, unknown>>;
    const application = graph.find((node) => node['@type'] === 'WebApplication');

    expect(application).toBeDefined();
    expect(application?.['applicationCategory']).toBe('BusinessApplication');
    expect(application?.['offers']).toBeUndefined();
    expect(graph.some((node) => node['@type'] === 'Product')).toBe(false);
  });

  it('does not present unverified plan exclusions as facts', () => {
    render(<LandingPage />);
    const row = screen.getByRole('row', { name: /appointment request capture/i });
    expect(within(row).getByText('Not specified')).toBeInTheDocument();
  });
});
