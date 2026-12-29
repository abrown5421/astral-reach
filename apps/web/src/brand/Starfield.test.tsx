import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import starfieldCss from './Starfield.module.css?raw';
import {
  FIELD_SIZE,
  MOTE_COUNT,
  PLANET,
  STARFIELD_SEED,
  STREAK_COUNT,
  Starfield,
  motion,
  starfield,
} from './Starfield';

describe('starfield', () => {
  it('is the same for the same seed and different for another', () => {
    expect(starfield(STARFIELD_SEED, 50)).toEqual(starfield(STARFIELD_SEED, 50));
    expect(starfield([1, 2, 3, 4], 50)).not.toEqual(starfield(STARFIELD_SEED, 50));
  });

  it('keeps every star inside the field, with a few bright glints', () => {
    const stars = starfield(STARFIELD_SEED, 280);
    expect(stars).toHaveLength(280);
    for (const star of stars) {
      expect(star.x).toBeGreaterThanOrEqual(0);
      expect(star.x).toBeLessThanOrEqual(FIELD_SIZE);
      expect(star.y).toBeGreaterThanOrEqual(0);
      expect(star.y).toBeLessThanOrEqual(FIELD_SIZE);
      expect(star.opacity).toBeGreaterThan(0);
      expect(star.opacity).toBeLessThanOrEqual(1);
    }
    const glints = stars.filter((s) => s.glint).length;
    expect(glints).toBeGreaterThan(0);
    expect(glints).toBeLessThan(30);
  });

  it('keeps the first star of the fixed seed where AR-0380 put it', () => {
    // Seed regression: the animated backdrop must not move the still stars.
    expect(starfield(STARFIELD_SEED, 1)).toMatchSnapshot();
  });

  it('draws decoration only, hidden from screen readers', () => {
    const { container } = render(<Starfield count={10} horizon />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelectorAll('circle').length).toBe(10 + 3);
    expect(container.querySelector('[data-animated]')).toBeNull();
  });
});

describe('the moving layers (AR-0399)', () => {
  const stars = starfield(STARFIELD_SEED, 280);
  const scene = motion(STARFIELD_SEED, stars);

  it('is the same for the same seed and different for another', () => {
    expect(motion(STARFIELD_SEED, stars)).toEqual(scene);
    expect(motion([1, 2, 3, 4], stars)).not.toEqual(scene);
  });

  it('twinkles about a quarter of the ordinary stars, slowly', () => {
    const ordinary = stars.filter((s) => !s.glint).length;
    expect(scene.twinkles.length).toBeGreaterThan(ordinary * 0.15);
    expect(scene.twinkles.length).toBeLessThan(ordinary * 0.35);
    for (const t of scene.twinkles) {
      expect(stars[t.index]?.glint).toBe(false);
      expect(t.period).toBeGreaterThanOrEqual(3);
      expect(t.period).toBeLessThanOrEqual(9);
      expect(t.delay).toBeLessThanOrEqual(0);
      expect(t.low).toBeGreaterThan(0);
      expect(t.low).toBeLessThan(1);
    }
    expect(scene.glints).toHaveLength(stars.filter((s) => s.glint).length);
  });

  it('drifts dust along the band, from off the field to off the field, over about a minute', () => {
    expect(scene.motes).toHaveLength(MOTE_COUNT);
    for (const m of scene.motes) {
      expect(m.duration).toBeGreaterThanOrEqual(60);
      expect(m.duration).toBeLessThanOrEqual(120);
      // It starts beyond the lower-left end of the band and ends beyond the upper-right end.
      expect(m.x + m.from.x).toBeLessThan(0);
      expect(m.y + m.from.y).toBeGreaterThan(FIELD_SIZE);
      expect(m.x + m.to.x).toBeGreaterThan(FIELD_SIZE);
      expect(m.y + m.to.y).toBeLessThan(0);
    }
  });

  it('flies a few shooting stars down and to the left, rarely', () => {
    expect(scene.streaks).toHaveLength(STREAK_COUNT);
    const perMinute = scene.streaks.reduce((sum, s) => sum + 60 / s.period, 0);
    expect(perMinute).toBeGreaterThan(2);
    expect(perMinute).toBeLessThan(5);
    for (const s of scene.streaks) {
      expect(s.travel.x).toBeLessThan(0);
      expect(s.travel.y).toBeGreaterThan(0);
    }
  });

  it('puts the planet surface on its visible cap', () => {
    expect(scene.land.length).toBeGreaterThanOrEqual(5);
    expect(scene.clouds.length).toBeGreaterThan(0);
    const top = PLANET.cy - PLANET.r;
    for (const shape of [...scene.land, ...scene.clouds]) {
      const ys = [...shape.d.matchAll(/-?\d+(?:\.\d+)?/g)]
        .map((match) => Number(match[0]))
        .filter((_, i) => i % 2 === 1);
      for (const y of ys) {
        expect(y).toBeGreaterThan(top - 60);
        expect(y).toBeLessThan(FIELD_SIZE + 60);
      }
    }
  });

  it('draws the animated scene as stacked layers, still hidden from screen readers', () => {
    const { container } = render(<Starfield horizon animated />);
    const root = container.querySelector('[data-animated]');
    expect(root?.getAttribute('aria-hidden')).toBe('true');
    expect(root?.querySelectorAll('svg').length).toBe(5);
    // Every star is drawn once, in the still layer or the twinkling one.
    const starCircles = root?.querySelectorAll('circle[opacity]').length ?? 0;
    expect(starCircles).toBe(stars.length + MOTE_COUNT);
    expect(root?.querySelectorAll('use').length).toBe(9);
  });

  it('stops every animation under reduced motion', () => {
    const reduced = starfieldCss.slice(starfieldCss.indexOf('@media (prefers-reduced-motion'));
    const animated = [...starfieldCss.matchAll(/\.(\w+) \{\n\s+animation:/g)].map((m) => m[1]);
    expect(animated.length).toBeGreaterThanOrEqual(6);
    for (const name of animated) expect(reduced).toContain(`.${name}`);
    expect(reduced).toContain('animation: none');
  });

  it('moves only transforms and opacity', () => {
    const keyframes = [...starfieldCss.matchAll(/@keyframes \w+ \{([\s\S]*?)\n\}/g)];
    expect(keyframes.length).toBeGreaterThan(0);
    for (const [, body] of keyframes) {
      const properties = [...(body ?? '').matchAll(/([a-z-]+):/g)].map((m) => m[1]);
      for (const property of properties) expect(['opacity', 'transform']).toContain(property);
    }
  });
});
