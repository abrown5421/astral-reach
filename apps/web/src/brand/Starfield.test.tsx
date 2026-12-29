import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import starfieldCss from './Starfield.module.css?raw';
import {
  FIELD_SIZE,
  MOTE_COUNT,
  PLANET,
  STARFIELD_SEED,
  DUST_CENTER,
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

  it('streams dust outward from behind the emblem, in every direction, over about a minute (AR-0400)', () => {
    expect(scene.motes).toHaveLength(MOTE_COUNT);
    const quadrants = new Set<string>();
    for (const m of scene.motes) {
      expect(m.duration).toBeGreaterThanOrEqual(40);
      expect(m.duration).toBeLessThanOrEqual(90);
      const start = { x: m.x + m.from.x - DUST_CENTER.x, y: m.y + m.from.y - DUST_CENTER.y };
      const end = { x: m.x + m.to.x, y: m.y + m.to.y };
      // It starts near the center...
      expect(Math.hypot(start.x, start.y)).toBeLessThan(100);
      // ...and ends beyond the field.
      const outside = end.x < 0 || end.x > FIELD_SIZE || end.y < 0 || end.y > FIELD_SIZE;
      expect(outside).toBe(true);
      // Its resting point lies on the same ray, between the two.
      const rest = { x: m.x - DUST_CENTER.x, y: m.y - DUST_CENTER.y };
      expect(Math.abs(rest.x * start.y - rest.y * start.x)).toBeLessThan(
        Math.hypot(rest.x, rest.y) * 1.5,
      );
      quadrants.add(`${Math.sign(rest.x)},${Math.sign(rest.y)}`);
    }
    expect(quadrants).toEqual(new Set(['1,1', '1,-1', '-1,1', '-1,-1']));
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
