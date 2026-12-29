// The sound player (AR-0394; 0122, 0124): turns a Sound Cue into sound with the browser's Web Audio
// API. One audio context, created and resumed on the player's first click or key press (browsers
// keep audio locked until then). Files are fetched and decoded on first use, then kept.
//
// The rules from 0122 and 0124:
// - a missing file plays its fallback, or nothing;
// - gain = cue volume × category volume × master volume, silent when sound is off;
// - the same cue at most once per 150 ms;
// - at most four sounds at once, a higher-priority cue taking the lowest one's slot;
// - in a hidden tab, only Notifications play;
// - a batch plays only its highest-priority cue;
// - each cue stops at its length cap, fading over the last quarter-second, and starts after any
//   silence at the head of its file.
import { CATALOG, resolveCue, type CueId } from './catalog';
import { gainFor, getSoundSettings, type SoundSettings } from './settings';

export const REPEAT_MS = 150;
export const MAX_VOICES = 4;
export const FADE_SECONDS = 0.25;
/** A sample quieter than this counts as silence at the head of a file. */
export const SILENCE_LEVEL = 0.01;
/** Never skip more than this much of a file's head. */
export const MAX_SKIP_SECONDS = 0.5;

/** What the player needs from the browser, so tests can supply fakes. */
export interface SoundEnvironment {
  readonly createContext: () => AudioContext;
  readonly fetchFile: (url: string) => Promise<ArrayBuffer>;
  /** Milliseconds, for the repeat rule. */
  readonly now: () => number;
  readonly isHidden: () => boolean;
  readonly settings: () => SoundSettings;
  readonly warn: (message: string) => void;
}

interface Voice {
  readonly cue: CueId;
  readonly priority: number;
  readonly source: AudioBufferSourceNode;
}

interface Loaded {
  readonly buffer: AudioBuffer;
  /** Where the sound starts, past any silence at the head. */
  readonly offset: number;
}

export function soundUrl(cue: CueId): string {
  return `/sounds/${cue}.mp3`;
}

export class SoundPlayer {
  private context: AudioContext | null = null;
  private readonly files = new Map<CueId, Promise<Loaded | null>>();
  private readonly lastStart = new Map<CueId, number>();
  private voices: Voice[] = [];

  constructor(private readonly env: SoundEnvironment) {}

  /** Whether the first click or key press has unlocked audio. */
  get unlocked(): boolean {
    return this.context !== null;
  }

  /** Create and resume the audio context. Call from a user gesture. */
  unlock(): void {
    if (this.context === null) {
      try {
        this.context = this.env.createContext();
      } catch {
        return;
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
  }

  /** Start loading cues ahead of their first use. */
  preload(cues: readonly CueId[]): void {
    if (this.context === null) return;
    for (const cue of cues) {
      const resolved = resolveCue(cue);
      if (resolved !== null) void this.load(resolved);
    }
  }

  /** Play a cue (or its fallback). Resolves once it starts, or is dropped. */
  async play(cue: CueId): Promise<void> {
    const context = this.context;
    if (context === null) return;
    const resolved = resolveCue(cue);
    if (resolved === null) return;
    const entry = CATALOG[cue];
    const played = CATALOG[resolved];
    if (this.env.isHidden() && entry.category !== 'notifications') return;
    const gain = gainFor(this.env.settings(), entry.category, played.volume);
    if (gain <= 0) return;
    const now = this.env.now();
    const last = this.lastStart.get(cue);
    if (last !== undefined && now - last < REPEAT_MS) return;
    this.lastStart.set(cue, now);

    const loaded = await this.load(resolved);
    if (loaded === null) return;
    if (!this.makeRoom(entry.priority)) return;

    const source = context.createBufferSource();
    source.buffer = loaded.buffer;
    const node = context.createGain();
    const length = Math.min(played.maxSeconds, loaded.buffer.duration - loaded.offset);
    const start = context.currentTime;
    node.gain.setValueAtTime(gain, start);
    if (length > FADE_SECONDS) {
      node.gain.setValueAtTime(gain, start + length - FADE_SECONDS);
      node.gain.linearRampToValueAtTime(0, start + length);
    }
    source.connect(node);
    node.connect(context.destination);
    const voice: Voice = { cue, priority: entry.priority, source };
    this.voices.push(voice);
    source.onended = () => {
      this.voices = this.voices.filter((v) => v !== voice);
    };
    source.start(start, loaded.offset, length);
  }

  /** Play only the highest-priority cue of a group (the first of equals). */
  async playBatch(cues: readonly (CueId | null)[]): Promise<void> {
    let best: CueId | null = null;
    for (const cue of cues) {
      if (cue === null) continue;
      if (best === null || CATALOG[cue].priority > CATALOG[best].priority) best = cue;
    }
    if (best !== null) await this.play(best);
  }

  /** Stop everything playing (tests, and turning sound off). */
  stopAll(): void {
    for (const voice of this.voices) {
      try {
        voice.source.stop();
      } catch {
        // Already stopped.
      }
    }
    this.voices = [];
  }

  /** Free a slot for a cue of this priority; false if every slot holds a cue at least as important. */
  private makeRoom(priority: number): boolean {
    if (this.voices.length < MAX_VOICES) return true;
    let lowest: Voice | undefined;
    for (const voice of this.voices) {
      if (lowest === undefined || voice.priority < lowest.priority) lowest = voice;
    }
    if (lowest === undefined || lowest.priority >= priority) return false;
    const evicted = lowest;
    this.voices = this.voices.filter((v) => v !== evicted);
    try {
      evicted.source.stop();
    } catch {
      // Already stopped.
    }
    return true;
  }

  private load(cue: CueId): Promise<Loaded | null> {
    let file = this.files.get(cue);
    if (file === undefined) {
      file = this.decode(cue);
      this.files.set(cue, file);
    }
    return file;
  }

  private async decode(cue: CueId): Promise<Loaded | null> {
    const context = this.context;
    if (context === null) return null;
    try {
      const data = await this.env.fetchFile(soundUrl(cue));
      const buffer = await context.decodeAudioData(data);
      return { buffer, offset: leadingSilence(buffer) };
    } catch {
      this.env.warn(`Sound "${cue}" couldn't be loaded; it stays silent.`);
      return null;
    }
  }
}

/** Seconds of silence at the head of a sound, up to {@link MAX_SKIP_SECONDS}. */
export function leadingSilence(buffer: AudioBuffer): number {
  const limit = Math.min(buffer.length, Math.floor(buffer.sampleRate * MAX_SKIP_SECONDS));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );
  for (let i = 0; i < limit; i++) {
    for (const data of channels) {
      if (Math.abs(data[i] ?? 0) > SILENCE_LEVEL) return i / buffer.sampleRate;
    }
  }
  return limit / buffer.sampleRate;
}

/** The browser's environment. */
export function browserEnvironment(): SoundEnvironment {
  return {
    createContext: () => new AudioContext(),
    fetchFile: async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${String(response.status)}`);
      return response.arrayBuffer();
    },
    now: () => performance.now(),
    isHidden: () => document.visibilityState === 'hidden',
    settings: getSoundSettings,
    warn: (message) => {
      console.warn(message);
    },
  };
}
