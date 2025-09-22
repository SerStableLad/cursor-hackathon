import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input, FormField } from '../../ui/input';

describe('Input', () => {
  it('associates label and input and shows help', async () => {
    render(
      <FormField label="Name" helpText="Enter full name" input={<Input name="name" />} />
    );
    const input = screen.getByLabelText('Name');
    expect(input).toBeInTheDocument();
    expect(screen.getByText('Enter full name')).toBeInTheDocument();
    await userEvent.type(input, 'Ada');
    expect((input as HTMLInputElement).value).toBe('Ada');
  });

  it('shows error state and aria-invalid', () => {
    render(<FormField label="Email" error="Required" input={<Input name="email" />} />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
