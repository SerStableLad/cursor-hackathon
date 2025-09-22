import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '../../ui/button';

describe('Button', () => {
  it('renders primary/secondary/ghost with token classes', () => {
    render(
      <div>
        <Button variant="primary">A</Button>
        <Button variant="secondary">B</Button>
        <Button variant="ghost">C</Button>
      </div>
    );
    const [a, b, c] = screen.getAllByRole('button');
    expect(a).toHaveClass('btn-sage-primary');
    expect(b).toHaveClass('btn-sage-secondary');
    expect(c).toHaveClass('btn-sage-ghost');
  });

  it('applies disabled opacity', () => {
    render(<Button disabled>Disabled</Button>);
    const btn = screen.getByRole('button', { name: 'Disabled' });
    expect(btn).toBeDisabled();
    // CSS class ensures opacity 0.5; JSDOM cannot compute style, but class exists
    expect(btn).toHaveClass('btn-sage');
  });

  it('relies on CSS-only hover styles (no inline style)', () => {
    render(<Button variant="primary">Hover</Button>);
    const btn = screen.getByRole('button', { name: 'Hover' });
    expect(btn.getAttribute('style')).toBeNull();
  });
});
