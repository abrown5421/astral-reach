// A Commander's medicine, as stored (AR-0169; 0040, 0041 79f–79h, 0042 80f): which infection types
// have struck, which treatments are researched, resistance by type, and treatment doses in stock.
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

export const InfectionTypeSchema = z.enum(['viral', 'bacterial', 'fungal']);

const byType = (value: z.ZodType<number>) =>
  z.strictObject({ viral: value, bacterial: value, fungal: value });

export const CommanderMedicineSchema = z.strictObject({
  /** Infection types that have struck the crew: research needs samples from one (0041 79f). */
  seen: z.array(InfectionTypeSchema),
  /** Infection types whose matching treatment is researched. */
  researched: z.array(InfectionTypeSchema),
  /** Resistance level by type, 0–5: civilization-wide and permanent (0041 79g). */
  resistance: byType(z.number().int().min(0).max(5)),
  /** Doses of each matching treatment in stock. */
  supplies: z.strictObject({
    antiviral: z.number().int().min(0),
    antibacterial: z.number().int().min(0),
    antifungal: z.number().int().min(0),
  }),
});
export type CommanderMedicine = z.infer<typeof CommanderMedicineSchema>;
