// Los chequeos sin pantalla, en orden (npm run check: primero arma dist/). Sale con 1 si alguno falla.
import { closeLabs } from './lab.mjs';
import { screens } from './screens.mjs';
import { perf } from './perf.mjs';
import { gaps } from './gaps.mjs';
import { structureCheck } from './structure-check.mjs';
import { groundCheck } from './ground-check.mjs';
import { cost } from './cost.mjs';
import { animCheck } from './anim-check.mjs';
import { moveCheck } from './move-check.mjs';
import { metalCheck } from './metal-check.mjs';
import { coinCheck } from './coin-check.mjs';
import { steelCheck } from './steel-check.mjs';
import { piecesCheck } from './pieces-check.mjs';
import { sensesCheck } from './senses-check.mjs';
import { jumpCheck } from './jump-check.mjs';
import { houseCheck } from './house-check.mjs';
import { feelCheck } from './feel-check.mjs';
import { agileCheck } from './agile-check.mjs';
import { aimCheck } from './aim-check.mjs';
import { roomsCheck } from './rooms-check.mjs';
import { levelsCheck } from './levels-check.mjs';
import { challengesCheck, challengeModeCheck } from './challenges-check.mjs';
import { jumpFeelCheck } from './feel-tuning-check.mjs';
import { webgpuCheck } from './webgpu-check.mjs';
import { sfxCheck } from './sfx-check.mjs';
import { cityCheck } from './city-check.mjs';
import { wallCheck } from './wall-check.mjs';
import { kredikCheck } from './kredik-check.mjs';
import { hallsCheck } from './halls-check.mjs';
import { regionCheck } from './region-check.mjs';
import { lifeCheck } from './life-check.mjs';
import { terrisCheck } from './terris-check.mjs';
import { buildingsCheck } from './buildings-check.mjs';
import { netCheck } from './net-check.mjs';
import { skinCheck } from './skin-check.mjs';
import { routeCheck } from './route-check.mjs';
import { statsCheck } from './stats-check.mjs';
import { reconCheck } from './recon-check.mjs';
import { skillStatsCheck } from './skillstats-check.mjs';
import { partyCheck } from './party-check.mjs';
import { incomingCheck } from './incoming-check.mjs';
import { ironSkillsCheck } from './iron-skills-check.mjs';
import { breachCheck } from './breach-check.mjs';
import { roofCheck } from './roof-check.mjs';
import { progressCheck } from './progress-check.mjs';
import { soldierCheck } from './soldier-check.mjs';
import { crowdCheck } from './crowd-check.mjs';
import { kolossCheck } from './koloss-check.mjs';
import { aiCheck } from './ai-check.mjs';
import { encounterCheck } from './encounter-check.mjs';
import { navCheck } from './nav-check.mjs';
import { defenseCheck } from './defense-check.mjs';
import { meleeCheck } from './melee-check.mjs';
import { steelSkillsCheck } from './steel-skills-check.mjs';
import { pewterSkillsCheck } from './pewter-skills-check.mjs';
import { tinSkillsCheck } from './tin-skills-check.mjs';
import { npcStatesCheck } from './npc-states-check.mjs';
import { allomancerCheck } from './allomancer-check.mjs';
import { brassSkillsCheck } from './brass-skills-check.mjs';
import { copperSkillsCheck } from './copper-skills-check.mjs';
import { zincSkillsCheck } from './zinc-skills-check.mjs';
import { bronzeSkillsCheck } from './bronze-skills-check.mjs';

const CHECKS = [
  ['suelo', 'suelo', groundCheck], ['screens', 'screens', screens], ['perf', 'perf', perf], ['gaps', 'gaps', gaps],
  ['estructuras', 'estructuras', structureCheck], ['costos', 'costos', cost], ['anim', 'animaciones', animCheck],
  ['move', 'movimiento', moveCheck], ['metals', 'metales', metalCheck], ['coins', 'monedas', coinCheck],
  ['steel', 'empujar y tirar', steelCheck], ['pieces', 'piezas despiertas', piecesCheck], ['senses', 'sentidos', sensesCheck],
  ['jump', 'salto que perdona', jumpCheck], ['salto', 'salto nuevo (F43)', jumpFeelCheck], ['houses', 'casas', houseCheck], ['city', 'ciudad', cityCheck],
  ['wall', 'muralla', wallCheck], ['kredik', 'Kredik Shaw', kredikCheck], ['halls', 'salones de baile', hallsCheck], ['region', 'afueras', regionCheck], ['life', 'vida y ambiente', lifeCheck], ['terris', 'Terris bloqueada', terrisCheck], ['buildings', 'edificios', buildingsCheck],
  ['feel', 'sensación', feelCheck], ['agile', 'parkour y apuntado', agileCheck], ['mira', 'apuntado', aimCheck], ['rooms', 'salas de práctica', roomsCheck], ['niveles', 'niveles de metales y builds', levelsCheck], ['desafios', 'datos de los desafíos', challengesCheck], ['modo-desafios', 'modo de desafíos (L92)', challengeModeCheck], ['webgpu', 'pantalla sin WebGPU (L93)', webgpuCheck], ['sfx', 'sonidos', sfxCheck],
  ['red', 'red', netCheck], ['skin', 'personaje', skinCheck], ['route', 'recorrido de referencia', routeCheck], ['stats', 'stats y pozo de stat', statsCheck], ['recon', 'reconocido, resistencia e ítems', reconCheck], ['numeros', 'costo, recarga y daño por nivel', skillStatsCheck], ['party', 'grupo y aliados', partyCheck], ['aviso', 'aviso de ataque entrante', incomingCheck], ['hierro', 'habilidades de hierro', ironSkillsCheck],
  ['roofs', 'techos y paredes', roofCheck], ['brecha', 'brecha del barrio', breachCheck],
  ['progreso', 'progresión', progressCheck], ['soldado', 'soldado de prueba', soldierCheck], ['grupo', 'combate en grupo', crowdCheck], ['koloss', 'koloss', kolossCheck], ['inteligencia', 'enemigos inteligentes', aiCheck], ['encuentro', 'encuentro de referencia', encounterCheck], ['navmesh', 'navmesh de los NPC', navCheck], ['defensa', 'defensa del jugador', defenseCheck],
  ['golpe', 'cuerpo a cuerpo', meleeCheck], ['acero', 'habilidades de acero', steelSkillsCheck],
  ['peltre', 'habilidades de peltre', pewterSkillsCheck],
  ['estaño', 'habilidades de estaño', tinSkillsCheck], ['estados', 'estados de los NPC', npcStatesCheck],
  ['alomantico', 'alomántico enemigo', allomancerCheck],
  ['latón', 'habilidades de latón', brassSkillsCheck], ['cobre', 'habilidades de cobre', copperSkillsCheck], ['cinc', 'habilidades de cinc', zincSkillsCheck],
  ['bronce', 'habilidades de bronce', bronzeSkillsCheck],
];

// Sin nombres corren todos (integraciones y cierre de hito). Con nombres, solo esos: npm run check -- move steel
// (antes de mergear una tarea: lo que se implementó y lo que afecta directamente; ver SISTEMA_DE_TRABAJO.md).
// npm run check -- --lista muestra los nombres. Un chequeo que se rompe o se cuelga cuenta como FALLA y sigue el próximo (F38):
// CHECK_TIMEOUT=<segundos> cambia cuánto se espera a cada uno (900 si no).
const args = process.argv.slice(2);
if (args.includes('--lista')) {
  for (const [id, label] of CHECKS) console.log(`${id.padEnd(12)} ${label}`);
  process.exit(0);
}
const unknown = args.filter((a) => !CHECKS.some(([id]) => id === a));
if (unknown.length) {
  console.log(`no existe: ${unknown.join(', ')} (npm run check -- --lista)`);
  process.exit(1);
}
const LIMIT = Number(process.env.CHECK_TIMEOUT) || 900;
async function attempt(run) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no terminó en ${LIMIT} s (CHECK_TIMEOUT)`)), LIMIT * 1000); });
  try { return await Promise.race([run(), late]); } catch (e) {
    console.log(`ERROR ${e?.stack ?? e}`);
    await closeLabs();
    return false;
  } finally { clearTimeout(timer); }
}
const failed = [];
for (const [id, name, run] of CHECKS) {
  if (args.length && !args.includes(id)) continue;
  const from = Date.now(), passed = await attempt(run);
  console.log(`${passed ? 'OK   ' : 'FALLA'} ${name} (${Math.round((Date.now() - from) / 1000)} s)`);
  if (!passed) failed.push(id);
}
console.log(failed.length ? `\nFallan ${failed.length}: ${failed.join(', ')}` : '\nTodo OK');
process.exit(failed.length ? 1 : 0);
