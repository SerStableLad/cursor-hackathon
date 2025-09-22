import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Checkbox } from '../../ui/checkbox';

describe('Checkbox', () => {
  it('toggles with label click', async () => {
    render(<Checkbox label="Accept" name="accept" />);
    const cb = screen.getByLabelText<HTMLInputElement>('Accept');
    expect(cb.checked).toBe(false);
    await userEvent.click(cb.labels![0]);
    expect(cb.checked).toBe(true);
  });

  it('supports indeterminate state', () => {
    render(<Checkbox label="All" indeterminate />);
    const cb = screen.getByLabelText<HTMLInputElement>('All');
    expect(cb.indeterminate).toBe(true);
  });
});
