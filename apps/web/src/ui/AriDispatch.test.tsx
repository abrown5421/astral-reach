import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AriDispatch } from './AriDispatch';
import { Button } from './Button';

describe('AriDispatch', () => {
  it('is an article named by its subject, with the Institute, reference and body', () => {
    render(
      <AriDispatch reference="ARI-0080" subject="Formal review" issued="Year 3, month 4, day 12">
        <p>Your standing is under review.</p>
      </AriDispatch>,
    );
    const dispatch = screen.getByRole('article', { name: 'Formal review' });
    expect(dispatch.textContent).toContain('Astral Reach Institute');
    expect(dispatch.textContent).toContain('ARI-0080');
    expect(dispatch.textContent).toContain('Year 3, month 4, day 12');
    expect(dispatch.textContent).toContain('Your standing is under review.');
    // The seal is decoration: the Institute's name is written out.
    expect(dispatch.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(screen.queryByText('Response required')).toBeNull();
  });

  it('says when a response is required and offers the response actions', () => {
    render(
      <AriDispatch
        reference="ARI-0081"
        subject="Order issued"
        responseRequired
        actions={<Button variant="exceptional">Review dispatch</Button>}
      >
        <p>Deliver the requested Nutrillium.</p>
      </AriDispatch>,
    );
    expect(screen.getByText('Response required')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Review dispatch' })).toBeDefined();
  });
});
