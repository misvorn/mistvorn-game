// F35, F36: the levels that open with ?sala=<id>&poder=min|max (main.js) and their buttons in Escape → Salas (world-panel.js).
import { BUILD_LEVELS } from './builds.js';
import { METAL_LEVELS } from './metals.js';
import { VFX_ROOMS } from './vfx-room.js';   // LG4 (temporales): se borran al cerrar LG4

export const LEVELS = [...METAL_LEVELS, ...BUILD_LEVELS];
export const findLevel = (id) => [...LEVELS, ...VFX_ROOMS].find((l) => l.id === id || l.alias === id) ?? null;   // (LG4: las salas de prueba se abren por ?sala=, fuera de LEVELS: no las recorren los chequeos ni el menú)
