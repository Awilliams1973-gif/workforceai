import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConversationsPage from './ConversationsPage';

const query = vi.hoisted(() => ({
  result: { data: [] as object[], error: null },
  deleteResult: { data: [{ id: 'conversation' }] as object[], error: null },
}));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({ limit: () => Promise.resolve(query.result) }),
      }),
      delete: () => ({
        eq: () => ({ select: () => Promise.resolve(query.deleteResult) }),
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
    query.deleteResult = { data: [{ id: 'conversation' }], error: null };
  });

  it('removes a conversation after confirmation and reports a blocked delete', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    query.result.data = [{ ...conversation, business_id: 'business' }];
    query.deleteResult = { data: [], error: null };
    render(<ConversationsPage />);
    await screen.findAllByText('Please contact me');
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    expect(await screen.findByText('Unable to delete this conversation. Please try again.')).toBeInTheDocument();

    query.result.data = [];
    query.deleteResult = { data: [{ id: 'conversation' }], error: null };
    fireEvent.click(screen.getByRole('button', { name: 'Delete conversation' }));
    expect(await screen.findByText('No conversations yet')).toBeInTheDocument();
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
