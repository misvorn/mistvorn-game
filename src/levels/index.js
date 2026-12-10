// F35, F36: the levels that open with ?sala=<id>&poder=min|max (main.js) and their buttons in Escape → Salas (world-panel.js).
import { BUILD_LEVELS } from './builds.js';
import { METAL_LEVELS } from './metals.js';

export const LEVELS = [...METAL_LEVELS, ...BUILD_LEVELS];
export const findLevel = (id) => LEVELS.find((l) => l.id === id) ?? null;
