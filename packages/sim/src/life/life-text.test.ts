import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { checkBlocklist } from '../moderation/index.js';
import { allBodies } from '../space/bodies.js';
import { NATIVE_NAME_PARTS, SPECIES_NAME_PARTS } from '../text/templates/v3.js';
import {
  CURRENT_TEMPLATE_VERSION,
  renderTemplate,
  TEMPLATES,
  TEXT_TYPES,
  textSeed,
  textSlot,
} from '../text/index.js';
import type { TextType } from '../text/types.js';
import { generateBiosphere } from './biosphere.js';
import { placeEnclaves } from './enclaves.js';
import { generateEnclaves } from './identity.js';
import {
  ARCHETYPE_FACT_KEYS,
  enclaveProfile,
  enclaveProfileFacts,
  speciesDescription,
  speciesDescriptionFacts,
} from './life-text.js';
import {
  bodyNameSubject,
  enclaveNameSubject,
  nativeName,
  nativeNameFacts,
  speciesCommonName,
  speciesCommonNameFacts,
  speciesName,
  speciesNameFacts,
  speciesNameSubject,
} from './names.js';
import { ENCLAVE_ARCHETYPES } from './schemas.js';
import { generateBodySpecies } from './species.js';

const tools = GENERATOR_V1;
const seed = tools.seeds.root('life-text-1');
const galaxy = tools.space.galaxy(seed);
const placements = placeEnclaves(seed, tools, galaxy);
const enclaves = generateEnclaves(seed, tools, galaxy, placements);

const write = (type: TextType, subject: string, facts: unknown) =>
  renderTemplate(
    type,
    facts,
    textSeed(seed, textSlot(type.id, subject)),
    CURRENT_TEMPLATE_VERSION,
    TEMPLATES,
  );

/** Every Enclave written end to end: names, its founder and its profile. */
const written = enclaves.map((enclave) => {
  const placement = placements.find((p) => p.id === enclave.id);
  if (!placement) throw new Error(`no placement for ${enclave.id}`);
  const system = galaxy.field
    .nearest(placement.homePosition, 3)
    .find((s) => s.id === placement.homeSystemId);
  if (!system) throw new Error('no home system');
  const detail = galaxy.system(system);
  const body = allBodies(detail.planets).find((b) => b.id === placement.homeBodyId);
  const physics = detail.physics.get(placement.homeBodyId);
  if (!body || !physics) throw new Error('no home body');
  const language = nativeNameFacts(enclave);
  const name = write(nativeName, enclaveNameSubject(enclave.id), language);
  const homeWorldName = write(nativeName, bodyNameSubject(system.id, body.id), language);
  const founder = placement.founder;
  const scientificName = write(
    speciesName,
    speciesNameSubject(system.id, founder.id),
    speciesNameFacts(founder, physics),
  );
  const founderName = write(
    speciesCommonName,
    speciesNameSubject(system.id, founder.id),
    speciesCommonNameFacts(founder, physics),
  );
  const facts = enclaveProfileFacts(
    enclave,
    { name, homeWorldName, founderName, exilerName: '' },
    { systems: placement.systemIds.length, sectors: placement.sectorIds.length },
  );
  const species = generateBodySpecies(detail.seed, tools, {
    stars: detail.stars,
    body,
    conditions: physics,
    biosphere: generateBiosphere(detail.seed, tools, body, physics),
    enclaveHome: true,
  });
  const descriptions = species.map((s) => {
    const subject = speciesNameSubject(system.id, s.id);
    const f = speciesDescriptionFacts(s, physics, {
      commonName: write(speciesCommonName, subject, speciesCommonNameFacts(s, physics)),
      scientificName: write(speciesName, subject, speciesNameFacts(s, physics)),
      worldName: homeWorldName,
    });
    return { facts: f, text: write(speciesDescription, subject, f) };
  });
  return {
    enclave,
    language,
    name,
    homeWorldName,
    scientificName,
    facts,
    profile: write(enclaveProfile, enclave.id, facts),
    descriptions,
  };
});

describe('native names and life text (AR-0089)', () => {
  it('registers the five text types in the current template version', () => {
    for (const type of [
      nativeName,
      speciesName,
      speciesCommonName,
      speciesDescription,
      enclaveProfile,
    ]) {
      expect(TEXT_TYPES.get(type.id)).toBe(type);
      expect(TEMPLATES.templateFor(CURRENT_TEMPLATE_VERSION, type.id)).toBeDefined();
    }
  });

  it('names deterministically, in each Enclave’s language', () => {
    for (const w of written.slice(0, 10)) {
      expect(write(nativeName, enclaveNameSubject(w.enclave.id), w.language)).toBe(w.name);
      expect(w.name).toMatch(/^[A-Z][a-z]+$/);
      expect(w.homeWorldName).toMatch(/^[A-Z][a-z]+$/);
      expect(w.scientificName).toMatch(/^[A-Z][a-z]+ [a-z]+$/);
    }
    expect(new Set(written.map((w) => w.name)).size).toBeGreaterThan(written.length * 0.8);
    expect(bodyNameSubject('s-5-2:15-1:3', 'b3-m1')).toBe('s-5-2_15-1_3.b3-m1');
  });

  it('passes the name filter in every combination', () => {
    const blocked: string[] = [];
    let checked = 0;
    for (const [starts, middles, endings] of Object.values(NATIVE_NAME_PARTS)) {
      for (const a of starts) {
        for (const b of ['', ...middles]) {
          for (const c of endings) {
            checked++;
            if (!checkBlocklist(`${a}${b}${c}`).allowed) blocked.push(`${a}${b}${c}`);
          }
        }
      }
    }
    const epithets = Object.values(SPECIES_NAME_PARTS.epithets).flat();
    for (const a of SPECIES_NAME_PARTS.genusStarts) {
      for (const b of SPECIES_NAME_PARTS.genusEndings) {
        for (const c of epithets) {
          checked++;
          if (!checkBlocklist(`${a}${b} ${c}`).allowed) blocked.push(`${a}${b} ${c}`);
        }
      }
    }
    expect(checked).toBeGreaterThan(6000);
    expect(blocked).toEqual([]);
  });

  it('writes every Enclave profile and species description within its limit, from valid facts', () => {
    for (const w of written) {
      enclaveProfile.facts.parse(w.facts);
      expect(w.profile.length).toBeLessThanOrEqual(enclaveProfile.maxLength);
      expect(w.profile).toContain(w.name);
      for (const d of w.descriptions) {
        speciesDescription.facts.parse(d.facts);
        expect(d.text.length).toBeLessThanOrEqual(speciesDescription.maxLength);
        expect(d.text).toContain(d.facts.commonName);
      }
    }
    expect(written.flatMap((w) => w.descriptions).length).toBeGreaterThan(50);
  });

  it('explains a body through its world', () => {
    const all = written.flatMap((w) => w.descriptions);
    const heavy = all.find((d) => d.facts.heavyGravity && !d.facts.massless);
    if (heavy) expect(heavy.text).toContain('low and dense');
    const sapient = all.filter((d) => d.facts.sapient);
    expect(sapient.length).toBe(written.length);
    for (const d of sapient) expect(d.text).toContain('sapient');
  });

  it('reads noticeably differently by archetype', () => {
    const base = enclaveProfile.examples[0];
    if (!base) throw new Error('no example');
    const paragraphs = ENCLAVE_ARCHETYPES.map((archetype) => {
      const key = ARCHETYPE_FACT_KEYS[archetype];
      const facts = {
        ...base,
        archetype: Object.fromEntries(
          Object.values(ARCHETYPE_FACT_KEYS).map((k) => [k, k === key]),
        ),
      };
      return write(enclaveProfile, 'same-subject', facts).split('\n\n')[1] ?? '';
    });
    expect(new Set(paragraphs).size).toBe(ENCLAVE_ARCHETYPES.length);
    for (const p of paragraphs) expect(p.length).toBeGreaterThan(40);
  });
});
