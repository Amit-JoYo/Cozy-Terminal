/** Parallel finger piers: one (linear, ring and arc), two (twin: B and C) or three (comb: B, C and D). Kept apart so config and decor can both use it. */
export const pierCount = (def: { plan?: 'linear' | 'twin' | 'comb' | 'ring' | 'arc' }) => def.plan === 'comb' ? 3 : def.plan === 'twin' ? 2 : 1;
