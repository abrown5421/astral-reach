import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { checkBlocklist } from '../moderation/index.js';
import {
  CURRENT_TEMPLATE_VERSION,
  renderTemplate,
  TEMPLATE_SOURCES,
  TEMPLATES,
  TEXT_TYPES,
} from '../text/index.js';
import { galaxyName, galaxyNameSeed } from './index.js';

const tools = GENERATOR_V1;
const nameOf = (label: string, version = CURRENT_TEMPLATE_VERSION) =>
  renderTemplate(galaxyName, {}, galaxyNameSeed(tools.seeds.root(label)), version, TEMPLATES);

describe('galaxy names (AR-0075)', () => {
  it('is a registered text type', () => {
    expect(TEXT_TYPES.get('galaxy-name')).toBe(galaxyName);
  });

  it('is deterministic per galaxy and varies between galaxies', () => {
    expect(nameOf('galaxy-a')).toBe(nameOf('galaxy-a'));
    const names = new Set(Array.from({ length: 300 }, (_, i) => nameOf(`galaxy-${i}`)));
    expect(names.size).toBeGreaterThan(250);
    for (const name of names) expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(['galaxy-a', 'galaxy-b', 'galaxy-c'].map((g) => nameOf(g))).toMatchSnapshot();
  });

  it('renders the same in galaxies pinned to version 1, from the version that introduced it', () => {
    expect(nameOf('galaxy-a', 1)).toBe(nameOf('galaxy-a'));
  });

  it('passes the name filter in every combination', () => {
    const source = TEMPLATE_SOURCES[2]?.['galaxy-name'];
    if (source === undefined) throw new Error('no galaxy-name template in version 2');
    const picks = [...source.matchAll(/\{#pick\}(.*?)\{\/pick\}/g)].map((m) =>
      (m[1] ?? '').split('{#or}'),
    );
    expect(picks).toHaveLength(3);
    const [firsts = [], endings = [], forms = []] = picks;
    const blocked: string[] = [];
    for (const first of firsts) {
      for (const ending of endings) {
        for (const form of forms) {
          const name = `${first}${ending} ${form}`;
          if (!checkBlocklist(name).allowed) blocked.push(name);
        }
      }
    }
    expect(firsts.length * endings.length * forms.length).toBeGreaterThan(2000);
    expect(blocked).toEqual([]);
  });
});
