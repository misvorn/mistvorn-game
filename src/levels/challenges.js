// F39: the challenges, one per metal: the first loop of the game and how it teaches to play (design: docs/DESAFIOS.md).
// Only data: the mode that runs them is L92 and how they look, G23. Each one is a station of metals.js (its place, its enemies
// and its hard goal), played at the minimum level against the clock.
//   const c = findChallenge('metal-acero');   won(c, S) · lost(c, S) · medal(c, seconds)     (S: level.S, after level.go(c.station))
import { burst, METAL_LEVELS } from './metals.js';

export const MEDALS = ['oro', 'plata', 'bronce'];
/** The rules they all share. The clock starts with her first key, not before: reading is free. Losing starts the station again by
 *  itself after FADE s, and the restart key does it at once; from losing to having control again, less than RETRY s. */
export const RULES = { RETRY: 1, FADE: 0.35, POWER: 'min' };

/** What kind the first one she struck was. */
const firstStruck = (S) => S.all('hit', (e) => e.mine)[0]?.npc.kind;
/** Mixes the places of the enemies, so the bronze has to be used every time. */
const mixed = (foes, random = Math.random) => {
  const spots = foes.map((f) => f.at);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  return foes.map((f, i) => ({ ...f, at: spots[i] }));
};

/** level, station: where; text: what she has to do (its goal: the hard one of the station); lose: when the try is over (dying always
 *  is), with `why` said in a few words; times: seconds for gold, silver and bronze, loose on purpose (they teach, they will be the tutorial); ghost: her best try runs with her. */
export const CHALLENGES = [
  { level: 'metal-acero', station: 0, text: 'Subí al techo de la fundición', teaches: 'Lo fijo no se mueve: te mueve a vos.', times: [10, 18, 30], ghost: true },
  { level: 'metal-hierro', station: 0, text: 'Cruzá los pórticos sin tocar el piso', teaches: 'El hierro es tu soga: enganchar, soltar y volver a enganchar.', times: [10, 16, 30], ghost: true,
    why: 'Tocaste el piso', lose: (S) => S.ctl.onFloor && S.ctl.position.y < 1 },
  { level: 'metal-peltre', station: 1, text: 'Llevate a tres de una sola embestida', teaches: 'Primero la línea, después la fuerza.', times: [6, 12, 25], ghost: true,
    why: 'No llegaste a tres', lose: (S) => S.all('cast', (e) => e.id === 'pewter_charge').some((e) => S.time - e.t > 1.5) && burst(S.all('impact', (e) => e.id === 'pewter_charge'), 0.7) < 3 },
  { level: 'metal-estano', station: 3, text: 'Llegá al aro sin que te vean', teaches: 'Mirar antes de moverse: por dónde vinieron y por dónde van a pasar.', times: [30, 50, 90], ghost: true,
    why: 'Te vieron', lose: (S) => !S.unseen },
  { level: 'metal-cinc', station: 3, text: 'Contagiá la furia a tres de una vez', teaches: 'Una emoción en el lugar justo mueve a todo el grupo.', times: [8, 15, 30], ghost: true,
    why: 'Contagiaste a pocos', lose: (S) => S.n('contagion') > 0 && S.n('contagion', (e) => e.count >= 3) === 0 },
  { level: 'metal-laton', station: 3, text: 'Rendí a los dos sin matar a ninguno', teaches: 'Saber cuándo dejar de pegar.', times: [20, 35, 60], ghost: false,
    why: 'Lo mataste', lose: (S) => S.foes.some((f) => f.down && !f.surrendered) },
  { level: 'metal-cobre', station: 1, text: 'Que el señuelo aturda a dos', teaches: 'Elegir a quién miran, y no estar ahí.', times: [15, 25, 45], ghost: false,
    why: 'Explotó con pocos cerca', lose: (S) => S.n('decoyBlast') > 0 && (S.mem.blasts ?? 0) > 0 && (S.mem.caught ?? 0) < 2 },
  { level: 'metal-bronce', station: 0, text: 'Tu primer golpe, al Nacido de la bruma', teaches: 'Saber quién es quién antes de atacar.', times: [15, 25, 45], ghost: false, foes: mixed,
    why: 'Ese no era', lose: (S) => firstStruck(S) !== undefined && firstStruck(S) !== 'nacido' },
].map((c) => ({ ...c, id: c.level, metal: METAL_LEVELS.find((l) => l.id === c.level).metal }));

export const findChallenge = (id) => CHALLENGES.find((c) => c.id === id) ?? null;
export const stationOf = (c) => METAL_LEVELS.find((l) => l.id === c.level).stations[c.station];
export function won(c, S) {
  const goal = stationOf(c).goals[1];
  return Number(goal.count(S)) >= (goal.need ?? 1);
}
export const lost = (c, S) => !won(c, S) && !!c.lose?.(S);
/** 'oro', 'plata', 'bronce' or null (done, without a medal). */
export const medal = (c, seconds) => MEDALS[c.times.findIndex((t) => seconds <= t)] ?? null;
