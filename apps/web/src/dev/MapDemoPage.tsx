// The map demo (AR-0059), development builds only: the shared map with thousands of stand-in
// objects, to try pan, zoom, selection and the list alternative. Objects come from the seeded RNG,
// so every load shows the same map.
import { createRng, rootSeed } from '@astral-reach/sim';
import { useMemo, useState } from 'react';
import { usePageTitle } from '../app/page-title';
import { MapView, type MapObject, type Rect } from '../map';
import styles from './MapDemoPage.module.css';

const BOUNDS: Rect = { minX: 0, minY: 0, maxX: 10_000, maxY: 10_000 };
export const DEMO_OBJECT_COUNT = 5_000;

export function demoObjects(count = DEMO_OBJECT_COUNT): MapObject[] {
  const rng = createRng(rootSeed('map-demo'));
  return Array.from({ length: count }, (_, i) => ({
    id: `stand-in-${i + 1}`,
    x: rng.range(BOUNDS.minX, BOUNDS.maxX),
    y: rng.range(BOUNDS.minY, BOUNDS.maxY),
    radius: rng.range(4, 30),
    label: `Stand-in ${String(i + 1).padStart(4, '0')}`,
  }));
}

export function MapDemoPage() {
  usePageTitle('Map demo');
  const objects = useMemo(() => demoObjects(), []);
  const [selected, setSelected] = useState<MapObject | null>(null);
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Map demo (development builds only)</h1>
        <p>
          {DEMO_OBJECT_COUNT.toLocaleString('en-US')} stand-in objects.{' '}
          <span aria-live="polite">
            {selected === null
              ? 'Nothing selected.'
              : `Selected: ${selected.label} at (${Math.round(selected.x)}, ${Math.round(selected.y)}).`}
          </span>
        </p>
      </header>
      <div className={styles.mapArea}>
        <MapView
          label="Demo map"
          objects={objects}
          bounds={BOUNDS}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
        />
      </div>
    </main>
  );
}
