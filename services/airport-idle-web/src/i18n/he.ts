import { HE_BUILD } from './he.build';
import { HE_GAME } from './he.game';
import { HE_GOALS } from './he.goals';
import { HE_WORLD } from './he.world';

/** Hebrew text with nikud (vowel marks), keyed by the English text used in the code. Each area keeps its own file so edits never collide. */
export const HE: Record<string, string> = { ...HE_BUILD, ...HE_GOALS, ...HE_WORLD, ...HE_GAME };
export const HE_PARTS = { build: HE_BUILD, goals: HE_GOALS, world: HE_WORLD, game: HE_GAME };
