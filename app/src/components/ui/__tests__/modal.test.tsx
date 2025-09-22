import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from '../../ui/modal';
import React from 'react';

function Wrapper() {
  const [open, setOpen] = React.useState(true);
  return (
    <div>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="title">
        <h2 id="title">Dialog</h2>
        <button onClick={() => setOpen(false)}>Close</button>
      </Modal>
    </div>
  );
}

describe('Modal', () => {
  it('closes on Escape', async () => {
    render(<Wrapper />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
