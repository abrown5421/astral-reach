// AR-0012: every line marked `// banned` must be reported by the sim purity lint rules.
// This file is ignored by normal linting and never built; purity.test.mjs lints it on purpose.
/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-require-imports */

import { readFileSync } from 'node:fs'; // banned
import express from 'express'; // banned
import { something } from '@astral-reach/api'; // banned
import { z } from 'zod';
import { createRng } from '../src/rng/index.js';

export const a = Date.now(); // banned
export const b = new Date(); // banned
export const c = performance.now(); // banned
export const d = Math.random(); // banned
export const e = crypto.getRandomValues(new Uint8Array(4)); // banned
export const f = setTimeout(() => undefined, 10); // banned
export const g = setInterval(() => undefined, 10); // banned
export const h = queueMicrotask(() => undefined); // banned
export const i = process.env; // banned
export const j = window.location; // banned
export const k = document.title; // banned
export const l = globalThis.fetch; // banned
export const m = fetch('https://example.com'); // banned
export const n = require('fs'); // banned
export const o = Buffer.from('x'); // banned
export const p = localStorage.getItem('x'); // banned

// Allowed: Zod, relative imports, the seeded Rng.
export const ok = [z.string(), createRng([1, 2, 3, 4]).nextFloat()];
