import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from '../App'

// Mock Clerk wrappers to simulate signed-out state
vi.mock('@clerk/clerk-react', () => ({
  SignedIn: () => <></>,
  SignedOut: ({ children }: any) => <>{children}</>,
  UserButton: () => <div data-testid="user-button" />,
  SignInButton: ({ children }: any) => <>{children}</>,
  SignUpButton: ({ children }: any) => <>{children}</>,
}))

beforeEach(() => {
  // Navigate to a protected route without ?noauth=1 to trigger guard
  window.history.pushState({}, '', '/forecast')
})

describe('Navigation guards', () => {
  it('shows sign-in prompt on protected route when unauthenticated', () => {
    render(<App />)
    expect(screen.getByText(/Sign in required/i)).toBeInTheDocument()
  })
})
