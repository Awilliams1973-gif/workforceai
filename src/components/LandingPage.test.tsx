import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import LandingPage from '@/components/LandingPage';

describe('LandingPage', () => {
  it('labels the example conversation and does not present unverified results', () => {
    render(<LandingPage />);
    expect(screen.getByText('Example conversation with sample business details and pricing.')).toBeInTheDocument();
    expect(screen.queryByText('Leads this week')).not.toBeInTheDocument();
    expect(screen.queryByText('Missed calls')).not.toBeInTheDocument();
    expect(screen.queryByText('More leads captured')).not.toBeInTheDocument();
    expect(screen.queryByText('Average response time')).not.toBeInTheDocument();
  });
});
