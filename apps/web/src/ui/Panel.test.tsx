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

  it('takes the framed and exceptional variants, still named by its heading', () => {
    render(
      <>
        <Panel title="Colonial administration" variant="framed">
          Seven holdings.
        </Panel>
        <Panel title="Milestone available" variant="exceptional">
          Requirements fulfilled.
        </Panel>
      </>,
    );
    expect(screen.getByRole('region', { name: 'Colonial administration' }).className).toMatch(
      /framed/,
    );
    expect(screen.getByRole('region', { name: 'Milestone available' }).className).toMatch(
      /exceptional/,
    );
  });
});
