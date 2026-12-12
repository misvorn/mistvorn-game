// F35, F36: the levels that open with ?sala=<id>&poder=min|max (main.js) and their buttons in Escape → Salas (world-panel.js).
import { BUILD_LEVELS } from './builds.js';
import { METAL_LEVELS } from './metals.js';
import { VFX_ROOM } from './vfx-room.js';   // LG4 (temporal): se borra al cerrar LG4

export const LEVELS = [...METAL_LEVELS, ...BUILD_LEVELS];
export const findLevel = (id) => [...LEVELS, VFX_ROOM].find((l) => l.id === id) ?? null;   // (LG4: la sala temporal se abre por ?sala=, fuera de LEVELS: no la recorren los chequeos ni el menú)
