// LF9: cada habilidad suena según su metal, a partir de los eventos del contrato 19 (slots.js): un sonido al empezar
// (cast:start), al salir el poder (cast:hit), al terminar una sostenida (cast:end) y al pegarle a alguien (impact). Sirve
// para cualquier habilidad que emita los eventos: no hay que anotarlas una por una.
//   const castSounds = createCastSounds({ slots, sfx });   castSounds.demo('iron_claw', 0.22): lo mismo a mano (el panel º)
import { find } from '../progression/skill-tree.js';

/** Las que ya suenan solas: las monedas, empujar y tirar, y el enganche del balanceo (main.js, hearPowers). */
const OWN = new Set(['steel_light_push', 'iron_pull', 'steel_combat_coin', 'steel_shotgun', 'iron_swing']);
/** El daño de estos metales ya suena como golpe (F32, `blow`): su impact no suma otro. */
const BLOWS = new Set(['steel', 'pewter']);
/** s: un cast:start pegado a su cast:hit (los poderes de un toque) no suena; un cast:end antes de HELD, tampoco. */
export const CAST_TIMES = { TOGETHER: 0.08, HELD: 0.4 };

/** Qué fase suena (o null) para un evento de `id` en `now`; `seen` guarda cuándo salió y cuándo empezó cada una. */
export function castPhase(seen, event, id, now) {
  const s = (seen[id] ??= { hit: -Infinity, start: -Infinity });
  const metal = find(id)?.metal;
  if (!metal || OWN.has(id)) return null;
  if (event === 'cast:hit') { s.hit = now; return 'hit'; }
  if (event === 'cast:start') { s.start = now; return now - s.hit < CAST_TIMES.TOGETHER ? null : 'start'; }
  if (event === 'cast:end') return now - s.start > CAST_TIMES.HELD ? 'end' : null;
  return BLOWS.has(metal) ? null : 'impact';
}

export function createCastSounds({ slots, sfx, now = () => performance.now() / 1000 }) {
  const seen = {};
  for (const event of ['cast:start', 'cast:hit', 'cast:end', 'impact']) slots.on(event, ({ skill_id, target }) => {
    const phase = castPhase(seen, event, skill_id, now());
    if (phase) sfx.play('cast', phase === 'impact' ? target?.position ?? null : null, { metal: find(skill_id).metal, phase });
  });
  return {
    demo(id, lands) {
      const metal = find(id.replace(/_end$/, ''))?.metal;
      if (!metal) return;
      if (id.endsWith('_end')) { sfx.play('cast', null, { metal, phase: 'end' }); return; }
      if (lands > CAST_TIMES.TOGETHER) sfx.play('cast', null, { metal, phase: 'start' });
      sfx.play('cast', null, { metal, phase: 'hit', delay: lands });
    },
  };
}
