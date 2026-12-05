import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import BillingPage from '@/components/BillingPage';

const { rows, openBillingPortal } = vi.hoisted(() => ({
  rows: { current: [] as unknown[] },
  openBillingPortal: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        in: () => ({ order: () => ({ limit: () => Promise.resolve({ data: rows.current, error: null }) }) }),
      }),
    }),
  },
}));

vi.mock('@/lib/stripe', async () => {
  const actual = await vi.importActual<typeof import('@/lib/stripe')>('@/lib/stripe');
  return { ...actual, openBillingPortal };
});

describe('BillingPage plan management', () => {
  beforeEach(() => {
    openBillingPortal.mockReset();
  });

  it('offers Manage plan to subscribers and surfaces portal errors', async () => {
    rows.current = [{ plan_name: 'starter', status: 'active', current_period_end: null }];
    openBillingPortal.mockRejectedValue(new Error('Could not open billing management.'));
    render(<BillingPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Manage plan' }));
    expect(openBillingPortal).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not open billing management.');
  });

  it('hides Manage plan for free users', async () => {
    rows.current = [];
    render(<BillingPage />);
    await waitFor(() => expect(screen.getByText('Plans & Billing')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Manage plan' })).not.toBeInTheDocument();
  });
});
