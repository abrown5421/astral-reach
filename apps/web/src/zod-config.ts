// Zod builds a faster object parser with `new Function` when it can. The pages' content security
// policy forbids eval (AR-0376), and even Zod's caught probe for it is reported as a violation, so
// turn it off before any schema exists: main.tsx imports this module first. Parsing gives the same
// results either way.
import { z } from 'zod';

z.config({ jitless: true });
