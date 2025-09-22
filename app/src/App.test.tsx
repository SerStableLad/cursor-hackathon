import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import App from './App';

// Mock Clerk components to avoid provider requirements in unit tests
vi.mock('@clerk/clerk-react', () => ({
  UserButton: () => <div data-testid="user-button" />,
  SignInButton: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SignUpButton: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock convex/react to render children directly and avoid data fetching
vi.mock('convex/react', () => ({
  Authenticated: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Unauthenticated: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useQuery: () => ({ viewer: 'Test', numbers: [] }),
  useMutation: () => vi.fn(),
}));

describe('App', () => {
  it('renders the header text', () => {
    render(<App />);
    // Assert header banner contains the exact product name text
    const header = screen.getByRole('banner')
    expect(within(header).getByText(/^Sage$/)).toBeInTheDocument();
  });
});
