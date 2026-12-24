import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';
import { Panel } from './Panel';

describe('Panel', () => {
  it('is a region named by its heading, with its actions reachable', () => {
    render(
      <Panel title="Cargo" actions={<Button>Unload</Button>}>
        Hold empty.
      </Panel>,
    );
    const region = screen.getByRole('region', { name: 'Cargo' });
    expect(region.textContent).toContain('Hold empty.');
    expect(screen.getByRole('button', { name: 'Unload' })).toBeDefined();
  });
});
