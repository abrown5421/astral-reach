import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapView } from './MapView';
import type { MapObject } from './spatial';

// The viewport is 800×600 and the bounds 100×100, so the map fits at zoom 6 centered on (50, 50):
// world (x, y) is drawn at screen (400 + (x − 50)·6, 300 + (y − 50)·6).
const OBJECTS: MapObject[] = [
  { id: 'center', x: 50, y: 50, radius: 2, label: 'Center' },
  { id: 'corner', x: 10, y: 10, radius: 2, label: 'Corner' },
  { id: 'east', x: 90, y: 50, radius: 2, label: 'East' },
];
const BOUNDS = { minX: 0, minY: 0, maxX: 100, maxY: 100 };

function fakeContext() {
  const calls: string[] = [];
  const ctx = new Proxy(
    {},
    {
      get: (_t, name) =>
        typeof name === 'string' && name.endsWith('Style')
          ? ''
          : () => void calls.push(String(name)),
      set: () => true,
    },
  );
  return { ctx, calls };
}

function Harness({ onSelect }: { readonly onSelect: (o: MapObject | null) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <MapView
      label="Test map"
      objects={OBJECTS}
      bounds={BOUNDS}
      selectedId={selected}
      onSelect={(o) => {
        setSelected(o?.id ?? null);
        onSelect(o);
      }}
      listLimit={2}
    />
  );
}

async function renderMap() {
  const onSelect = vi.fn();
  render(<Harness onSelect={onSelect} />);
  const canvas = screen.getByRole('application', { name: 'Test map' });
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(r));
  });
  return { onSelect, canvas };
}

const clickAt = (canvas: HTMLElement, x: number, y: number) => {
  fireEvent.pointerDown(canvas, { button: 0, clientX: x, clientY: y, pointerId: 1 });
  fireEvent.pointerUp(canvas, { button: 0, clientX: x, clientY: y, pointerId: 1 });
};

describe('MapView', () => {
  const { ctx, calls } = fakeContext();
  beforeEach(() => {
    calls.length = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 800, height: 600 }),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('draws the objects in view', async () => {
    await renderMap();
    expect(calls.filter((c) => c === 'arc')).toHaveLength(3);
  });

  it('selects the object under a click, and nothing on empty space', async () => {
    const { onSelect, canvas } = await renderMap();
    clickAt(canvas, 160, 60);
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[1]);
    clickAt(canvas, 641, 302);
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[2]);
    clickAt(canvas, 700, 500);
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('pans on a drag without selecting', async () => {
    const { onSelect, canvas } = await renderMap();
    fireEvent.pointerDown(canvas, { button: 0, clientX: 400, clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 460, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(canvas, { button: 0, clientX: 460, clientY: 300, pointerId: 1 });
    expect(onSelect).not.toHaveBeenCalled();
    // The world moved right by 60 px, so the center object is now under (460, 300).
    clickAt(canvas, 460, 300);
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[0]);
  });

  it('lists the objects in view, and choosing one selects the same object a click would', async () => {
    const { onSelect } = await renderMap();
    const list = screen.getByRole('region', { name: 'In view' });
    expect(within(list).getByText('2 of 3; zoom in to narrow')).toBeDefined();
    const buttons = within(list).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Center', 'Corner']);
    await userEvent.click(buttons[1] as HTMLElement);
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[1]);
    expect(buttons[1]?.getAttribute('aria-pressed')).toBe('true');
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('works from the keyboard: zoom, pan, select the nearest, clear', async () => {
    const { onSelect, canvas } = await renderMap();
    canvas.focus();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[0]);
    await userEvent.keyboard('{Escape}');
    expect(onSelect).toHaveBeenLastCalledWith(null);
    // Zoomed in ×6 (to 36 px a unit), the view is about x 39–61: only Center.
    await userEvent.keyboard('++++++++');
    const list = screen.getByRole('region', { name: 'In view' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Center']);
    await userEvent.keyboard('0');
    expect(within(list).getByText('2 of 3; zoom in to narrow')).toBeDefined();
    await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[2]);
  });

  it('zooms with the wheel about the pointer', async () => {
    const { onSelect, canvas } = await renderMap();
    // Zoom in ×3.5 over the corner object: it stays under the pointer, and the view (about
    // x 2–41) leaves Center and East out.
    for (let i = 0; i < 5; i++)
      fireEvent.wheel(canvas, { deltaY: -100, clientX: 160, clientY: 60 });
    clickAt(canvas, 160, 60);
    expect(onSelect).toHaveBeenLastCalledWith(OBJECTS[1]);
    const list = screen.getByRole('region', { name: 'In view' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Corner']);
  });
});

describe('MapView zoom limits', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 800, height: 600 }),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => vi.restoreAllMocks());

  it('lets a large map zoom in far enough to tell close objects apart', async () => {
    const objects: MapObject[] = [
      { id: 'a', x: 5000, y: 5000, radius: 1, label: 'A' },
      { id: 'b', x: 5004, y: 5000, radius: 1, label: 'B' },
      { id: 'c', x: 5100, y: 5000, radius: 1, label: 'C' },
    ];
    const onSelect = vi.fn();
    render(
      <MapView
        label="Big map"
        objects={objects}
        bounds={{ minX: 0, minY: 0, maxX: 10_000, maxY: 10_000 }}
        selectedId={null}
        onSelect={onSelect}
      />,
    );
    const canvas = screen.getByRole('application', { name: 'Big map' });
    // 42 steps of +, each ×1.25, from the fit zoom of 0.06 reach the default limit of 100 px a
    // unit: the view is 8 units wide, with A and B in it and C (100 units off) out.
    canvas.focus();
    await userEvent.keyboard('+'.repeat(42));
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith(objects[0]);
    const list = screen.getByRole('region', { name: 'In view' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['A', 'B']);
  });
});
