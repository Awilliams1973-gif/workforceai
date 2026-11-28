import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConversationsPage from './ConversationsPage';

const query = vi.hoisted(() => ({ result: { data: [] as object[], error: null } }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({ limit: () => Promise.resolve(query.result) }),
      }),
    }),
  },
}));

const conversation = {
  id: 'conversation',
  session_id: 'session',
  visitor_name: 'Visitor',
  visitor_email: 'visitor@example.com',
  visitor_phone: null,
  status: 'active',
  created_at: '2026-11-25T10:00:00Z',
  updated_at: '2026-11-25T10:00:00Z',
  messages: [{ id: 'message', sender: 'customer', text: 'Please contact me', created_at: '2026-11-25T10:00:00Z' }],
};

describe('ConversationsPage', () => {
  beforeEach(() => {
    query.result = { data: [], error: null };
  });

  it('shows a captured inquiry without an unsupported chat reply control', async () => {
    query.result.data = [{ ...conversation, business_id: 'business' }];
    render(<ConversationsPage />);
    expect((await screen.findAllByText('Please contact me')).length).toBeGreaterThan(0);
    expect(screen.getByText('This is an inquiry. Follow up using the contact details above.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /take over/i })).not.toBeInTheDocument();
  });

  it('keeps the existing public chat takeover control', async () => {
    query.result.data = [{ ...conversation, business_id: null }];
    render(<ConversationsPage />);
    expect((await screen.findAllByText('Please contact me')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Human Takeover' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh conversations' }));
    expect((await screen.findAllByText('Please contact me')).length).toBeGreaterThan(0);
  });
});
