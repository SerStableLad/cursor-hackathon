import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { contrastRatio } from '../../../lib/contrast';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - ensured by tsconfig resolveJsonModule
import tokens from '../../../../styles/tokens.json' assert { type: 'json' };
import { Badge } from '../../ui/badge';

describe('Badge', () => {
  it('renders filled and hollow variants', () => {
    render(
      <div>
        <Badge>Filled</Badge>
        <Badge variant="hollow">Hollow</Badge>
      </div>
    );
    const [filled, hollow] = screen.getAllByText(/Filled|Hollow/);
    expect(filled).toHaveClass('badge-sage-filled');
    expect(hollow).toHaveClass('badge-sage-hollow');
  });

  it('meets contrast expectations for filled/hollow usage', () => {
    // Filled: white on ink black is high contrast
    const filled = contrastRatio(tokens.color.riceWhite, tokens.color.inkBlack);
    expect(filled).toBeGreaterThanOrEqual(7); // comfortably AA/AAA
    // Hollow: ink on agedParchment meets AA for text
    const hollow = contrastRatio(tokens.color.inkBlack, tokens.color.agedParchment);
    expect(hollow).toBeGreaterThanOrEqual(4.5);
  });
});
