// El salto de feel-tuning (F43), sin navegador: corre controller.js en node sobre un piso plano y una cornisa, y compara
// el salto de antes (?salto=viejo) con el de ahora. Uso: npm run salto, o npm run check -- salto (F44)
//   - misma altura que antes (1 m parado, 1,5 m corriendo), menos tiempo en el aire (entre 0,7 y 0,95 s corriendo)
//   - corriendo llega al menos a JUMP_DIST (3 m)
//   - el daño por caída no cambia: cayendo de un salto desde 6 m, el golpe es el mismo que con la gravedad de siempre
//   - por debajo de donde saltó cae con la gravedad de siempre
import * as THREE from 'three';
import { pathToFileURL } from 'node:url';
import { createController } from '../src/character/controller.js';
import { FEEL } from '../src/character/feel-tuning.js';

const DT = 1 / 60;

function jump({ speed = 0, ground = () => 0, start = [0, 0, 0], hold = true, meshes = [] } = {}) {
  const ctl = createController({ heightAt: ground, meshes, start: new THREE.Vector3(...start) });
  const input = (o = {}) => ({ x: 0, y: speed ? 1 : 0, jump: false, jumpHeld: hold, walk: false, sprint: speed > 6, crouch: false, roll: false, ...o });
  for (let i = 0; i < 120; i++) ctl.update(DT, input(), 0);   // llega a su velocidad
  const x0 = ctl.position.z, y0 = ctl.position.y;
  let hit = 0;
  ctl.landed = (h) => { hit = Math.max(hit, h); };
  ctl.update(DT, input({ jump: true }), 0);
  let t = DT, apex = 0, below = 0;
  while (!ctl.onFloor && t < 5) {
    const vy = ctl.velocity.y;
    ctl.update(DT, input(), 0); t += DT; apex = Math.max(apex, ctl.position.y - y0);
    if (ctl.position.y < y0 - 0.5 && !ctl.onFloor) below = Math.max(below, (vy - ctl.velocity.y) / DT);   // la gravedad bajo la salida
  }
  return { air: t, apex, dist: Math.abs(ctl.position.z - x0), hit, below };
}

/** true si todo pasa. Deja el salto nuevo prendido al terminar. */
export async function jumpFeelCheck() {
  const fails = [];
  const ok = (cond, msg) => { console.log((cond ? 'OK    ' : 'FALLA ') + msg); if (!cond) fails.push(msg); };
  try {
    for (const [label, speed] of [['parado', 0], ['corriendo', 6]]) {
      FEEL.set('salto', false); const a = jump({ speed });
      FEEL.set('salto', true); const b = jump({ speed });
      console.log('      ' + label + ': antes ' + a.air.toFixed(2) + ' s, ' + a.apex.toFixed(2) + ' m, ' + a.dist.toFixed(2) + ' m  ·  ahora ' + b.air.toFixed(2) + ' s, ' + b.apex.toFixed(2) + ' m, ' + b.dist.toFixed(2) + ' m');
      ok(Math.abs(b.apex - a.apex) < 0.12, label + ': misma altura (' + a.apex.toFixed(2) + ' → ' + b.apex.toFixed(2) + ' m)');
      ok(b.air < a.air * 0.85, label + ': menos tiempo en el aire (' + a.air.toFixed(2) + ' → ' + b.air.toFixed(2) + ' s)');
      if (speed) { ok(b.air > 0.7 && b.air < 0.95, 'corriendo: entre 0,7 y 0,95 s en el aire'); ok(b.dist >= 3, 'corriendo: llega a 3 m o más (' + b.dist.toFixed(2) + ')'); }
    }
    // caer de un salto desde una cornisa de 6 m: el golpe tiene que ser el mismo
    const ledge = (x, z) => (z > -1.5 ? 6 : 0);
    FEEL.set('salto', false); const oldFall = jump({ speed: 6, ground: ledge, start: [0, 6, 12.5] });
    FEEL.set('salto', true); const newFall = jump({ speed: 6, ground: ledge, start: [0, 6, 12.5] });
    ok(Math.abs(oldFall.hit - newFall.hit) < 0.6, 'cornisa de 6 m: golpe ' + oldFall.hit.toFixed(1) + ' → ' + newFall.hit.toFixed(1) + ' m/s');
    // por debajo de donde saltó cae con la gravedad de siempre: el arco pesado es solo el del salto
    ok(Math.abs(newFall.below - 9.8) < 0.2, 'cornisa de 6 m: bajo la salida cae a ' + newFall.below.toFixed(1) + ' m/s² (en el aire ' + oldFall.air.toFixed(2) + ' → ' + newFall.air.toFixed(2) + ' s)');
    // soltando Espacio salta menos (salto variable sigue andando)
    const short = jump({ speed: 0, hold: false });
    ok(short.apex < 0.75, 'soltando Espacio salta menos (' + short.apex.toFixed(2) + ' m)');
  } finally { FEEL.set('salto', true); }
  if (fails.length) console.log(fails.length + ' fallas');
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await jumpFeelCheck()) ? 0 : 1);
