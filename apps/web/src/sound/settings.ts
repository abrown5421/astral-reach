// Sound settings (AR-0394; 0122): kept per browser in local storage, not on the account. Validated
// with Zod on read; anything missing, corrupt or from an unknown version gives the defaults.
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import type { Category } from './catalog';

export const SOUND_SETTINGS_KEY = 'astral-reach.sound';

const Level = z.number().min(0).max(1);

export const SoundSettingsSchema = z.object({
  version: z.literal(1),
  enabled: z.boolean(),
  master: Level,
  categories: z.object({ interface: Level, notifications: Level, events: Level }),
});
export type SoundSettings = z.infer<typeof SoundSettingsSchema>;

/** On by default, master 60%, every category 100% (0122). */
export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  version: 1,
  enabled: true,
  master: 0.6,
  categories: { interface: 1, notifications: 1, events: 1 },
};

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSoundSettings(): SoundSettings {
  const raw = storage()?.getItem(SOUND_SETTINGS_KEY);
  if (raw === null || raw === undefined) return DEFAULT_SOUND_SETTINGS;
  try {
    const parsed = SoundSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_SOUND_SETTINGS;
  } catch {
    return DEFAULT_SOUND_SETTINGS;
  }
}

let current: SoundSettings | null = null;
const listeners = new Set<() => void>();

export function getSoundSettings(): SoundSettings {
  current ??= readSoundSettings();
  return current;
}

export function setSoundSettings(next: SoundSettings): void {
  current = SoundSettingsSchema.parse(next);
  storage()?.setItem(SOUND_SETTINGS_KEY, JSON.stringify(current));
  for (const listener of listeners) listener();
}

/** Change part of the settings; levels are clamped to 0–1. */
export function updateSoundSettings(change: {
  enabled?: boolean;
  master?: number;
  category?: { name: Category; level: number };
}): void {
  const settings = getSoundSettings();
  setSoundSettings({
    ...settings,
    ...(change.enabled !== undefined && { enabled: change.enabled }),
    ...(change.master !== undefined && { master: clamp(change.master) }),
    categories:
      change.category === undefined
        ? settings.categories
        : { ...settings.categories, [change.category.name]: clamp(change.category.level) },
  });
}

export function resetSoundSettings(): void {
  setSoundSettings(DEFAULT_SOUND_SETTINGS);
}

/** Forget the cached copy (tests, and another tab changing storage). */
export function reloadSoundSettings(): void {
  current = null;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SOUND_SETTINGS_KEY) reloadSoundSettings();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The current settings, re-rendering when they change (here or in another tab). */
export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribe, getSoundSettings, () => DEFAULT_SOUND_SETTINGS);
}

/** The gain a cue plays at: its own volume × its category's × the master volume; 0 when off. */
export function gainFor(settings: SoundSettings, category: Category, volume: number): number {
  if (!settings.enabled) return 0;
  return volume * settings.categories[category] * settings.master;
}

function clamp(level: number): number {
  return Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
}
