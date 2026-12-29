// The sound files agree with the catalog (AR-0395; 0122, 0124): every cue marked as having a file
// has one, every file is a cue, every file has a credits row, and the folder stays small.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG, CUE_IDS, isCueId } from './catalog';

const FOLDER = join(__dirname, '../../public/sounds');
const FILE_LIMIT = 300 * 1024;
const FOLDER_LIMIT = 6 * 1024 * 1024;

const files = readdirSync(FOLDER).filter((name) => name.endsWith('.mp3'));
const cues = files.map((name) => name.slice(0, -'.mp3'.length));
const credits = readFileSync(join(FOLDER, 'CREDITS.md'), 'utf8');

describe('the sound files', () => {
  it('has a file for every cue the catalog says has one, and no others', () => {
    const marked = CUE_IDS.filter((cue) => CATALOG[cue].file);
    expect([...cues].sort()).toEqual([...marked].sort());
    for (const cue of cues) expect(isCueId(cue), cue).toBe(true);
  });

  it('credits every file', () => {
    for (const cue of cues) {
      expect(credits, cue).toMatch(new RegExp(`^\\|\\s*\`${cue}\`\\s*\\|`, 'm'));
    }
  });

  it('keeps each file under 300 KB and the folder under 6 MB', () => {
    let total = 0;
    for (const name of files) {
      const size = statSync(join(FOLDER, name)).size;
      expect(size, name).toBeLessThan(FILE_LIMIT);
      total += size;
    }
    expect(total).toBeLessThan(FOLDER_LIMIT);
  });

  it('holds real MP3 data', () => {
    for (const name of files) {
      const head = readFileSync(join(FOLDER, name)).subarray(0, 3);
      // An ID3 tag, or an MPEG frame sync.
      const id3 = head.toString('latin1') === 'ID3';
      const sync = head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0;
      expect(id3 || sync, name).toBe(true);
    }
  });
});
