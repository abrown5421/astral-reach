// The colors an Insignia may use (AR-0384, 0120): only the Cold Steel palette (0118), by name.
// The web app maps a name to its token (`steel-300` → `var(--steel-300)`); raw colors are never
// stored, so every Insignia stays in the game's look.

import { z } from 'zod';

export const INSIGNIA_COLORS = [
  'steel-950',
  'steel-900',
  'steel-800',
  'steel-700',
  'steel-600',
  'steel-500',
  'steel-400',
  'steel-300',
  'steel-200',
  'steel-100',
  'steel-50',
  'vacuum-1000',
  'vacuum-950',
  'vacuum-900',
  'vacuum-850',
  'vacuum-800',
  'vacuum-750',
  'vacuum-700',
  'vacuum-600',
  'vacuum-500',
  'gold-900',
  'gold-800',
  'gold-700',
  'gold-600',
  'gold-500',
  'gold-400',
  'gold-300',
  'gold-200',
  'gold-100',
  'gold-50',
  'signal-success',
  'signal-success-dark',
  'signal-warning',
  'signal-warning-dark',
  'signal-danger',
  'signal-danger-dark',
  'signal-info',
  'signal-info-dark',
  'nutrillium-inactive',
  'nutrillium-raw',
  'nutrillium-refined',
  'nutrillium-charged',
  'nutrillium-energized',
  'nutrillium-core',
] as const;

export const InsigniaColorSchema = z.enum(INSIGNIA_COLORS, {
  error: 'Use a color from the Cold Steel palette.',
});
export type InsigniaColor = z.infer<typeof InsigniaColorSchema>;
