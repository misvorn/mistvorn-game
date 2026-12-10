// LF9: cada habilidad suena con el instrumento de su metal y su propio motivo (notes.js), a partir de los eventos del contrato 19 (slots.js): un sonido al empezar
// (cast:start), al salir el poder (cast:hit), al terminar una sostenida (cast:end) y al pegarle a alguien (impact). Sirve
// para cualquier habilidad que emita los eventos: no hay que anotarlas una por una.
//   const castSounds = createCastSounds({ slots, sfx });   castSounds.demo('iron_claw', 0.22): lo mismo a mano (el panel º)
import { find } from '../progression/skill-tree.js';

/** Las que ya suenan solas: las monedas, empujar y tirar, y el enganche del balanceo (main.js, hearPowers). */
const OWN = new Set(['steel_light_push', 'iron_pull', 'steel_combat_coin', 'iron_swing']);
/** LF5: las que tienen un sonido propio en vez de notas. */
const SHOT = { steel_shotgun: 'shotgun' };
/** El daño de estos metales ya suena como golpe (F32, `blow`): su impact no suma otro. */
const BLOWS = new Set(['steel', 'pewter']);
/** s: un cast:start pegado a su cast:hit (los poderes de un toque) no suena; un cast:end antes de HELD, tampoco. */
export const CAST_TIMES = { TOGETHER: 0.08, HELD: 0.4 };

/** Qué fase suena (o null) para un evento de `id` en `now`; `seen` guarda cuándo salió y cuándo empezó cada una. */
export function castPhase(seen, event, id, now) {
  const s = (seen[id] ??= { hit: -Infinity, start: -Infinity, impact: -Infinity });
  const metal = find(id)?.metal;
  if (!metal || OWN.has(id)) return null;
  if (event === 'cast:hit') { s.hit = now; return 'hit'; }
  if (event === 'cast:start') { s.start = now; return now - s.hit < CAST_TIMES.TOGETHER ? null : 'start'; }
  if (event === 'cast:end') return now - s.start > CAST_TIMES.HELD ? 'end' : null;
  if (BLOWS.has(metal) || now - s.impact < CAST_TIMES.TOGETHER) return null;   // (F34: one that reaches several at once sounds once)
  s.impact = now;
  return 'impact';
}

export function createCastSounds({ slots, sfx, now = () => performance.now() / 1000 }) {
  const seen = {};
  for (const event of ['cast:start', 'cast:hit', 'cast:end', 'impact']) slots.on(event, ({ skill_id, target }) => {
    const phase = castPhase(seen, event, skill_id, now());
    if (phase === 'hit' && SHOT[skill_id]) sfx.play(SHOT[skill_id]);
    else if (phase && !SHOT[skill_id]) sfx.play('cast', phase === 'impact' ? target?.position ?? null : null, { metal: find(skill_id).metal, skill: skill_id, phase });
  });
  return {
    demo(id, lands) {
      const skill = id.replace(/_end$/, ''), metal = find(skill)?.metal;
      if (!metal) return;
      if (SHOT[id]) { setTimeout(() => sfx.play(SHOT[id]), lands * 1000); return; }
      if (id.endsWith('_end')) { sfx.play('cast', null, { metal, skill, phase: 'end' }); return; }
      if (lands > CAST_TIMES.TOGETHER) sfx.play('cast', null, { metal, skill, phase: 'start' });
      sfx.play('cast', null, { metal, skill, phase: 'hit', delay: lands });
    },
  };
}
