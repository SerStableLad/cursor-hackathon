import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Tabs from '../../ui/tabs';

describe('Tabs', () => {
  it('navigates with arrow keys and shows tabpanel', async () => {
    render(
      <Tabs defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
          <Tabs.Trigger value="three">Three</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">Panel 1</Tabs.Content>
        <Tabs.Content value="two">Panel 2</Tabs.Content>
        <Tabs.Content value="three">Panel 3</Tabs.Content>
      </Tabs>
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel 1');
    await userEvent.type(screen.getByRole('tab', { selected: true }), '{ArrowRight}');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel 2');
  });
});
