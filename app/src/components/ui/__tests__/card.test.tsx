import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Card from '../../ui/card';

describe('Card', () => {
  it('renders with slot structure', () => {
    render(
      <Card>
        <Card.Header>Header</Card.Header>
        <Card.Body>Body</Card.Body>
        <Card.Footer>Footer</Card.Footer>
      </Card>
    );
    expect(screen.getByText('Header')).toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
    expect(screen.getByText('Footer')).toBeInTheDocument();
  });

  it('has token classes for surface and shadow', () => {
    render(<Card>Content</Card>);
    const region = screen.getByText('Content').closest('[role="region"]') as HTMLElement;
    expect(region).toHaveClass('card-sage');
  });
});
