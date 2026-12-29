import { beforeEach, describe, expect, it } from 'vitest';
import { CATALOG, CUE_IDS, resolveCue, type CueId } from './catalog';
import {
  FADE_SECONDS,
  MAX_VOICES,
  REPEAT_MS,
  SoundPlayer,
  leadingSilence,
  type SoundEnvironment,
} from './player';
import {
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTINGS_KEY,
  gainFor,
  getSoundSettings,
  readSoundSettings,
  reloadSoundSettings,
  resetSoundSettings,
  updateSoundSettings,
  type SoundSettings,
} from './settings';

// ── A fake Web Audio context: records what starts, at what gain and for how long. ──────────

interface Started {
  readonly cue: string;
  readonly offset: number;
  readonly length: number;
  readonly gain: number;
  readonly ramp: number | null;
  stopped: boolean;
  end: () => void;
}

class FakeBuffer {
  readonly numberOfChannels = 1;
  constructor(
    readonly name: string,
    readonly duration: number,
    readonly sampleRate = 1000,
    private readonly silentHead = 0,
  ) {}
  get length() {
    return Math.round(this.duration * this.sampleRate);
  }
  getChannelData() {
    const data = new Float32Array(this.length);
    data.fill(0.5, Math.round(this.silentHead * this.sampleRate));
    return data;
  }
}

function fakeContext(
  started: Started[],
  durations: Record<string, number>,
  heads: Record<string, number>,
) {
  return {
    state: 'running',
    currentTime: 10,
    destination: {},
    resume: () => Promise.resolve(),
    decodeAudioData: (data: ArrayBuffer) => {
      const name = new TextDecoder().decode(data);
      return Promise.resolve(new FakeBuffer(name, durations[name] ?? 1, 1000, heads[name] ?? 0));
    },
    createGain() {
      const calls: { set: number[]; ramp: number | null } = { set: [], ramp: null };
      return {
        calls,
        gain: {
          setValueAtTime: (value: number) => calls.set.push(value),
          linearRampToValueAtTime: (_: number, at: number) => {
            calls.ramp = at;
          },
        },
        connect: () => undefined,
      };
    },
    createBufferSource() {
      let gainNode: { calls: { set: number[]; ramp: number | null } } | null = null;
      const source = {
        buffer: null as FakeBuffer | null,
        onended: null as (() => void) | null,
        connect: (node: typeof gainNode) => {
          gainNode = node;
        },
        start: (_at: number, offset: number, length: number) => {
          const entry: Started = {
            cue: source.buffer?.name ?? '?',
            offset,
            length,
            gain: gainNode?.calls.set[0] ?? NaN,
            ramp: gainNode?.calls.ramp ?? null,
            stopped: false,
            end: () => source.onended?.(),
          };
          started.push(entry);
          source.stop = () => {
            entry.stopped = true;
            source.onended?.();
          };
        },
        stop: () => undefined,
      };
      return source;
    },
  } as unknown as AudioContext;
}

interface Harness {
  readonly player: SoundPlayer;
  readonly started: Started[];
  readonly fetched: string[];
  readonly warnings: string[];
  clock: number;
  hidden: boolean;
  settings: SoundSettings;
  missing: Set<string>;
}

function harness(
  options: { durations?: Record<string, number>; heads?: Record<string, number> } = {},
) {
  const h = {
    started: [] as Started[],
    fetched: [] as string[],
    warnings: [] as string[],
    clock: 0,
    hidden: false,
    settings: DEFAULT_SOUND_SETTINGS,
    missing: new Set<string>(),
  } as Omit<Harness, 'player'> & { player?: SoundPlayer };
  const env: SoundEnvironment = {
    createContext: () => fakeContext(h.started, options.durations ?? {}, options.heads ?? {}),
    fetchFile: (url) => {
      h.fetched.push(url);
      const name = url.replace('/sounds/', '').replace('.mp3', '');
      if (h.missing.has(name)) return Promise.reject(new Error('404'));
      return Promise.resolve(new TextEncoder().encode(name).buffer);
    },
    now: () => h.clock,
    isHidden: () => h.hidden,
    settings: () => h.settings,
    warn: (message) => h.warnings.push(message),
  };
  h.player = new SoundPlayer(env);
  return h as Harness;
}

// ── The catalog ─────────────────────────────────────────────────────────────────────────────

describe('the cue catalog (0122, 0124)', () => {
  it('has all 50 cues, each in the category its prefix names', () => {
    expect(CUE_IDS).toHaveLength(50);
    for (const cue of CUE_IDS) {
      const { category } = CATALOG[cue];
      if (cue.startsWith('ui-')) expect(category).toBe('interface');
      else if (cue.startsWith('notify-')) expect(category).toBe('notifications');
      else expect(category).toBe('events');
    }
  });

  it("uses 0122's fallbacks, and no chain loops", () => {
    const fallbacks: Partial<Record<CueId, CueId>> = {
      'travel-plot-course': 'ui-confirm',
      'travel-jump-cancel': 'ui-panel-close',
      'diplomacy-war-declared': 'notify-critical',
      'diplomacy-favor-up': 'notify-general',
      'diplomacy-favor-down': 'notify-warning',
      'combat-alert': 'notify-critical',
      'combat-hit': 'vessel-damage',
      'combat-decision': 'notify-warning',
      'combat-victory': 'progress-unlock',
      'combat-defeat': 'notify-warning',
      'ari-transmission': 'notify-general',
      'ari-enforcement': 'notify-warning',
    };
    for (const cue of CUE_IDS) {
      expect(CATALOG[cue].fallback, cue).toBe(fallbacks[cue]);
      const seen = new Set<CueId>([cue]);
      let next = CATALOG[cue].fallback;
      while (next !== undefined) {
        expect(seen.has(next), `${cue} loops`).toBe(false);
        seen.add(next);
        next = CATALOG[next].fallback;
      }
    }
  });

  it('resolves a missing file to its fallback', () => {
    expect(resolveCue('notify-hail')).toBe('notify-hail');
    expect(resolveCue('travel-plot-course')).toBe('ui-confirm');
    expect(resolveCue('travel-jump-cancel')).toBe('ui-panel-close');
  });

  it("caps each cue's length by category, longer for the biggest moments (0124)", () => {
    expect(CATALOG['ui-click'].maxSeconds).toBe(0.8);
    expect(CATALOG['notify-hail'].maxSeconds).toBe(2.5);
    expect(CATALOG['vessel-damage'].maxSeconds).toBe(4);
    expect(CATALOG['progress-milestone'].maxSeconds).toBe(6);
    expect(CATALOG['colony-founded'].maxSeconds).toBe(6);
    expect(CATALOG['progress-succession'].maxSeconds).toBe(6);
  });

  it('keeps the click below the other interface cues', () => {
    expect(CATALOG['ui-click'].volume).toBeLessThan(CATALOG['ui-confirm'].volume);
  });
});

// ── Settings ────────────────────────────────────────────────────────────────────────────────

describe('sound settings', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadSoundSettings();
  });

  it('defaults to on, master 60%, every category 100%', () => {
    expect(readSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(DEFAULT_SOUND_SETTINGS).toMatchObject({ enabled: true, master: 0.6 });
  });

  it('survives a reload', () => {
    updateSoundSettings({ enabled: false, master: 0.3, category: { name: 'events', level: 0.5 } });
    reloadSoundSettings();
    expect(getSoundSettings()).toEqual({
      version: 1,
      enabled: false,
      master: 0.3,
      categories: { interface: 1, notifications: 1, events: 0.5 },
    });
  });

  it('falls back to the defaults on corrupt, invalid or unknown-version data', () => {
    for (const raw of [
      'not json',
      '{"version":1}',
      JSON.stringify({ ...DEFAULT_SOUND_SETTINGS, version: 2 }),
    ]) {
      localStorage.setItem(SOUND_SETTINGS_KEY, raw);
      expect(readSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
    }
  });

  it('clamps levels and resets', () => {
    updateSoundSettings({ master: 7 });
    expect(getSoundSettings().master).toBe(1);
    resetSoundSettings();
    expect(getSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('multiplies cue, category and master volumes, and is silent when off', () => {
    const settings = {
      ...DEFAULT_SOUND_SETTINGS,
      categories: { interface: 0.5, notifications: 1, events: 1 },
    };
    expect(gainFor(settings, 'interface', 0.8)).toBeCloseTo(0.8 * 0.5 * 0.6);
    expect(gainFor({ ...settings, enabled: false }, 'interface', 0.8)).toBe(0);
  });
});

// ── The player ──────────────────────────────────────────────────────────────────────────────

describe('the sound player', () => {
  it('plays nothing, and never throws, before audio unlocks', async () => {
    const h = harness();
    await h.player.play('notify-hail');
    expect(h.started).toHaveLength(0);
    expect(h.fetched).toHaveLength(0);
  });

  it('plays the cue at its gain once unlocked', async () => {
    const h = harness();
    h.player.unlock();
    await h.player.play('notify-hail');
    expect(h.started).toHaveLength(1);
    expect(h.started[0]?.cue).toBe('notify-hail');
    expect(h.started[0]?.gain).toBeCloseTo(CATALOG['notify-hail'].volume * 0.6);
  });

  it('plays a fallback for a cue with no file', async () => {
    const h = harness();
    h.player.unlock();
    await h.player.play('travel-plot-course');
    expect(h.started.map((s) => s.cue)).toEqual(['ui-confirm']);
  });

  it('stays silent when a file fails to load, warning once', async () => {
    const h = harness();
    h.missing.add('notify-hail');
    h.player.unlock();
    await h.player.play('notify-hail');
    h.clock += 1000;
    await h.player.play('notify-hail');
    expect(h.started).toHaveLength(0);
    expect(h.warnings).toHaveLength(1);
  });

  it('is silent when sound is off or a volume is zero', async () => {
    const h = harness();
    h.player.unlock();
    h.settings = { ...DEFAULT_SOUND_SETTINGS, enabled: false };
    await h.player.play('notify-hail');
    h.settings = {
      ...DEFAULT_SOUND_SETTINGS,
      categories: { interface: 1, notifications: 0, events: 1 },
    };
    await h.player.play('notify-hail');
    expect(h.started).toHaveLength(0);
  });

  it(`plays the same cue at most once per ${String(REPEAT_MS)} ms`, async () => {
    const h = harness();
    h.player.unlock();
    await h.player.play('ui-click');
    h.clock += REPEAT_MS - 1;
    await h.player.play('ui-click');
    h.clock += 1;
    await h.player.play('ui-click');
    expect(h.started).toHaveLength(2);
  });

  it(`keeps at most ${String(MAX_VOICES)} sounds; a more important cue takes the least important slot`, async () => {
    const h = harness();
    h.player.unlock();
    for (const cue of ['ui-click', 'ui-toggle', 'notify-general', 'notify-warning'] as const) {
      await h.player.play(cue);
    }
    // Every slot is busy; an equally unimportant cue is dropped.
    await h.player.play('ui-panel-open');
    expect(h.started).toHaveLength(4);
    // A critical notice takes the lowest-priority slot (the first click).
    await h.player.play('notify-critical');
    expect(h.started).toHaveLength(5);
    expect(h.started.filter((s) => s.stopped).map((s) => s.cue)).toEqual(['ui-click']);
  });

  it('frees a slot when a sound ends', async () => {
    const h = harness();
    h.player.unlock();
    for (const cue of [
      'notify-critical',
      'notify-hail',
      'notify-first-contact',
      'notify-distress-beacon',
    ] as const) {
      await h.player.play(cue);
    }
    h.started[0]?.end();
    await h.player.play('ui-click');
    expect(h.started).toHaveLength(5);
  });

  it('plays only Notifications in a hidden tab', async () => {
    const h = harness();
    h.player.unlock();
    h.hidden = true;
    await h.player.play('ui-click');
    await h.player.play('travel-jump');
    await h.player.play('notify-hail');
    expect(h.started.map((s) => s.cue)).toEqual(['notify-hail']);
  });

  it('plays only the highest-priority cue of a batch', async () => {
    const h = harness();
    h.player.unlock();
    await h.player.playBatch(['notify-general', null, 'notify-critical', 'notify-warning']);
    expect(h.started.map((s) => s.cue)).toEqual(['notify-critical']);
    await h.player.playBatch([null]);
    expect(h.started).toHaveLength(1);
  });

  it('stops each cue at its cap, fading out, and skips silence at the head (0124)', async () => {
    const h = harness({ durations: { 'vessel-damage': 30 }, heads: { 'vessel-damage': 0.2 } });
    h.player.unlock();
    await h.player.play('vessel-damage');
    const [played] = h.started;
    expect(played?.offset).toBeCloseTo(0.2);
    expect(played?.length).toBe(4);
    // The fade ends when the cue does (the context's clock started at 10 s).
    expect(played?.ramp).toBeCloseTo(10 + 4);
    expect(FADE_SECONDS).toBe(0.25);
  });

  it('plays a short file whole', async () => {
    const h = harness({ durations: { 'ui-toggle': 0.24 } });
    h.player.unlock();
    await h.player.play('ui-toggle');
    expect(h.started[0]?.length).toBeCloseTo(0.24);
  });

  it('fetches each file once', async () => {
    const h = harness();
    h.player.unlock();
    h.player.preload(['notify-hail', 'travel-plot-course']);
    await h.player.play('notify-hail');
    expect(h.fetched.sort()).toEqual(['/sounds/notify-hail.mp3', '/sounds/ui-confirm.mp3']);
  });
});

describe('leading silence', () => {
  it('finds where the sound starts, at most half a second in', () => {
    expect(leadingSilence(new FakeBuffer('a', 2, 1000, 0.3) as unknown as AudioBuffer)).toBeCloseTo(
      0.3,
    );
    expect(leadingSilence(new FakeBuffer('b', 2, 1000, 0) as unknown as AudioBuffer)).toBe(0);
    expect(leadingSilence(new FakeBuffer('c', 2, 1000, 1.5) as unknown as AudioBuffer)).toBe(0.5);
  });
});
