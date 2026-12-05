import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ContentPages from '@/components/ContentPages';

describe('content pages', () => {
  it('describes Rosie website chat and links its pricing source', () => {
    render(<ContentPages view="vs-rosie" />);
    expect(screen.getByText('Phone calls and website chat')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'public pricing page' })).toHaveAttribute('href', 'https://heyrosie.com/pricing');
  });

  it('does not list the staging-only inquiry pilot as shipped', () => {
    render(<ContentPages view="changelog" />);
    expect(screen.queryByText('Customer inquiry capture for your own website')).not.toBeInTheDocument();
  });
});
