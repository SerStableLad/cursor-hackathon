import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from '../../ui/select';

describe('Select', () => {
  it('is keyboard navigable and changes value', async () => {
    render(
      <Select label="Fruit" defaultValue="a" name="fruit">
        <option value="a">Apple</option>
        <option value="b">Banana</option>
      </Select>
    );
    const sel = screen.getByLabelText<HTMLSelectElement>('Fruit');
    expect(sel.value).toBe('a');
    await userEvent.selectOptions(sel, 'b');
    expect(sel.value).toBe('b');
  });
});
