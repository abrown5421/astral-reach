import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Table } from './Table';

interface Ore {
  readonly name: string;
  readonly tons: number;
}

const columns = [
  { key: 'name', header: 'Ore', cell: (row: Ore) => row.name },
  { key: 'tons', header: 'Tons', cell: (row: Ore) => row.tons, numeric: true },
];

describe('Table', () => {
  it('is a captioned table with column headers', () => {
    render(
      <Table
        caption="Ore in the hold"
        columns={columns}
        rows={[
          { name: 'Nutrillium', tons: 12 },
          { name: 'Iron', tons: 40 },
        ]}
        rowKey={(row) => row.name}
      />,
    );
    const table = screen.getByRole('table', { name: 'Ore in the hold' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Ore', 'Tons']);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByRole('cell', { name: '40' }).className).toMatch(/numeric/);
  });

  it('shows the empty state with no rows', () => {
    render(
      <Table
        caption="Ore in the hold"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.name}
        empty="The hold is empty."
      />,
    );
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('The hold is empty.')).toBeDefined();
  });
});
