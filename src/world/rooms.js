// Salas de práctica: cada una es un mundo aparte sobre piso plano (?sala=<id>; se eligen en el panel de Escape).
//   const room = createRoom(id, { scene, registry, physics });   room.meshes, room.solids, room.people, room.pieces
//   cada cuadro: room.update(dt, { player, metals, coins, registry })  y, después de la física, room.draw()
import * as THREE from 'three';
import { createBoxer, createYard } from './yard.js';
import { createMetalProps, createSwingCourse } from './metal-props.js';
import { createMetalPieces } from './metal-pieces.js';
import { createDummies } from './dummies.js';
import { createBodyDraw } from '../physics/draw.js';
import { MAT } from '../paint.js';

export const ROOMS = [
  ['hierro', 'Hierro'], ['acero', 'Acero'], ['detectar', 'Detectar enemigos'], ['sigilo', 'Que no te detecten'],
  ['parkour', 'Parkour'], ['lanzamiento', 'Lanzamiento'], ['balanceo', 'Balanceo'], ['vuelo', 'Vuelo'],
  // G27: una por metal, para probar sus poderes y efectos con soldados (rescatadas de la rama prueba-metales)
  ['prueba-peltre', 'Prueba: peltre'], ['prueba-estano', 'Prueba: estaño'], ['prueba-cinc', 'Prueba: cinc'],
  ['prueba-laton', 'Prueba: latón'], ['prueba-cobre', 'Prueba: cobre'], ['prueba-bronce', 'Prueba: bronce'],
  ['prueba-luz', 'Prueba: luz y rincones'],   // FG6: rincones, cajas y columnas para comparar la oclusión (?ao=suave|marcada|0)
  ['prueba-mapa', 'Prueba: minimapa y estaño'],   // LG15: cómo se marca la gente en el minimapa, a través de paredes
];
// lo que cada sala de prueba pide, como si viniera en la URL (main.js lo suma a los flags)
export const PROBE = {
  'prueba-peltre': { probar: 'peltre', soldados: '3' }, 'prueba-estano': { probar: 'estaño', soldados: '3' },
  'prueba-cinc': { probar: 'cinc', soldados: '3' }, 'prueba-laton': { probar: 'latón', soldados: '3', herido: '' },
  'prueba-cobre': { probar: 'cobre', soldados: '3' },
  'prueba-mapa': { probar: 'estaño,bronce,cobre', soldados: '6', alomanticos: 'nacido,ojo,lanzamonedas' }, 'prueba-bronce': { probar: 'bronce', soldados: '2', alomanticos: 'lanzamonedas,violento' },
};
const PROBE_TEXT = 'Los poderes están en las teclas de la barra (1-5, R, F, Z, X, C). Los soldados están adelante; Esc → Salas para cambiar de metal.';
export const flat = () => 0;
/** LG15 (Gabi, 2026-12-18): el cono de los guardias de las salas, sin bordes: se difumina hacia el alcance y hacia los costados (antes,
 *  un abanico liso al 12 %). Hacia +x local; `material.color` lo tiñe. */
function softCone() {
  const color = new THREE.Color(0xffd070);
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; varying vec2 vP;
      void main() {
        float r = length(vP) / ${GUARD.SEE.toFixed(2)}, a = abs(atan(vP.y, vP.x));
        float alpha = 0.096 * (1.0 - smoothstep(0.3, 1.0, r)) * (1.0 - smoothstep(${(GUARD.ANGLE - 0.35).toFixed(3)}, ${GUARD.ANGLE.toFixed(3)}, a)) * smoothstep(0.0, 0.05, r);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
        #include <colorspace_fragment>
      }`,
  });
  m.color = color;
  return m;
}
// los guardias: ven en un cono (agachado, a la mitad) y huelen el metal que quemes sin cobre
export const GUARD = { SEE: 15, SEE_LOW: 7, ANGLE: 0.96, SMELL: 18, SEEN: 1.4, SMELLED: 0.8, CALM: 0.6 };
const GOAL = [0, -46];
const TEXT = {
  hierro: 'F2 hierro: mirá un metal y mantené E para tirar. E apretada en el aire balancea en las anillas altas.',
  acero: 'F1 acero: mantené Q para empujar. Las cajas livianas vuelan, las pesadas te empujan.',
  detectar: 'F8 estaño ve a través de las paredes; F7 bronce siente quién quema metal (al que quema cobre, no).',
  sigilo: 'Llegá al aro dorado sin que te vean. Agachado (C) te ven menos. Quemar metal sin cobre (F6) te delata.',
  parkour: 'Shift contra obstáculos: saltarlos y treparlos; soltá Shift trepando para quedar colgada (W o Espacio suben). Colgado: A/D se desplaza, S+Espacio salta atrás. En el aire contra una pared: te deslizás y Espacio rebota. La pared alta no se trepa.',
  lanzamiento: 'Clic derecho o G tira monedas a los blancos. Acero empuja las cajas.',
  balanceo: 'F2 hierro: saltá y mantené E; soltá en la subida.',
  vuelo: 'F1 acero: clic derecho al piso y mantené para subir; empujá monedas y anclas. Espacio sostenido cayendo frena.',
  'prueba-peltre': PROBE_TEXT, 'prueba-estano': PROBE_TEXT, 'prueba-cinc': PROBE_TEXT,
  'prueba-laton': PROBE_TEXT + ' El soldado de la izquierda arranca herido.', 'prueba-cobre': PROBE_TEXT,
  'prueba-luz': 'Rincones, cajas y columnas para ver la luz. Compará ?ao=suave, ?ao=marcada y ?ao=0 (sin), y ?hora=dia o noche.',
  'prueba-bronce': PROBE_TEXT + ' Al fondo, dos alománticos.',
  'prueba-mapa': 'Mirá el minimapa. Blanco: los que ves; brumoso: los que oís o percibís con estaño; borde de color: alomántico descubierto (prismático, nacido de la bruma). '
    + 'Probá los estados del estaño (oído, Sentidos extremos, Marca del cazador: mira; Rastro: huellas), bronce y la nube de cobre. Detrás de las paredes hay soldados y alománticos.',
};
const BURN = { hierro: ['iron'], acero: ['steel'], detectar: ['tin', 'bronze'], balanceo: ['iron'], vuelo: ['steel'] };

export function createRoom(id, { scene, registry, physics }) {
  const meshes = [], solids = [], people = [], draws = [];
  const box = createBoxer(scene, flat, [0, 0], meshes);
  const iron = new THREE.MeshStandardMaterial({ color: 0x34322f, metalness: 0.7, roughness: 0.5 });
  const mesh = (geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; scene.add(m); return m; };
  const anchor = (x, y, z, label = 'ancla') => registry.addFixed(new THREE.Vector3(x, y, z), label, 'iron');

  /** Una anilla colgada de un poste, con el poste a un costado. */
  function ring(x, y, z) {
    meshes.push(mesh(new THREE.CylinderGeometry(0.1, 0.14, y + 0.6, 8), iron, x + 0.9, (y + 0.6) / 2, z));
    mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), iron, x + 0.45, y + 0.5, z);
    mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), iron, x, y, z);
    anchor(x, y, z, 'anilla');
  }
  /** Una placa de hierro clavada en una pared: ancla fija. */
  function plate(x, y, z) { mesh(new THREE.BoxGeometry(0.5, 0.5, 0.08), iron, x, y, z); anchor(x, y, z, 'placa'); }
  const lamps = (spots) => meshes.push(...createMetalProps(scene, flat, registry, spots));
  const swings = (spots, high) => meshes.push(...createSwingCourse(scene, flat, registry, spots, high));
  const dummies = (list) => people.push(...createDummies({ scene, heightAt: flat, list }));
  const wall = (w, h, d, x, z, mat = MAT.STONE) => box(w, h, d, mat, x, z);

  // con física: la reja, la puerta, el carro y el muro que se derrumba, y cajas sueltas de varios pesos
  let pieces = null;
  const crates = [];
  function movables(list) {
    if (!physics) return;
    pieces = createMetalPieces({ world: physics, scene, heightAt: flat, registry, at: [0, -14] });
    solids.push(...pieces.solids);
    const drawn = createBodyDraw(scene, new THREE.BoxGeometry(1, 1, 1), list.length);
    for (const [x, z, side, kg] of list) {
      const size = [side, side, side], position = new THREE.Vector3(x, side / 2 + 0.01, z);
      const body = physics.addBox({ size, position: position.toArray(), density: kg / 1000 / side ** 3, friction: 0.5 });
      const item = registry.add({ kind: 'body', metal: 'iron', position, mass: kg, label: `caja de ${kg} kg`, ref: { body, mass: kg / 1000, size } });
      solids.push({ body, size, nudge: kg < 70 ? kg : 0 });
      drawn.add(body, size, kg < 30 ? 0x8a6a45 : kg < 100 ? 0x5c4a38 : 0x34302c);
      crates.push(item);
    }
    draws.push(() => { drawn.draw(); for (const c of crates) c.position.fromArray(c.ref.body.position); });
  }

  // blancos: un disco que frena la moneda; la primera moneda que lo toca lo prende
  const targets = [];
  function target(x, y, z) {
    const face = new THREE.MeshStandardMaterial({ color: 0x8f2f22, roughness: 0.8 });
    meshes.push(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.15), face, x, y, z));
    meshes.push(mesh(new THREE.BoxGeometry(0.12, y - 0.45, 0.12), iron, x, (y - 0.45) / 2, z));
    targets.push({ at: new THREE.Vector3(x, y, z), face, hit: false });
  }

  let goal = null;
  switch (id) {
    case 'hierro':
      lamps([[-6, 2], [6, 2], [-12, -8], [12, -8], [-12, -26], [12, -26]]);
      for (const [x, y, z] of [[-4, 4, -2], [4, 7, -6], [-4, 10, -30], [4, 5, -34]]) ring(x, y, z);
      wall(14, 9, 0.6, 0, -42);
      for (const [x, y] of [[-5, 3], [0, 6], [5, 8]]) plate(x, y, -41.65);
      swings([[24, -10], [24, -25], [24, -40]]);
      movables([[-3, 0, 0.5, 15], [3, 0, 0.8, 60], [10, -2, 1.1, 200], [-10, -3, 0.5, 15]]);
      break;
    case 'acero':
      lamps([[-5, 3], [5, 3], [-8, -28], [8, -28]]);
      for (const [x, y, z] of [[-14, 6, -6], [14, 9, -6]]) ring(x, y, z);
      wall(16, 7, 0.6, 0, -40);
      for (const [x, y] of [[-6, 2], [-2, 5], [2, 2], [6, 5]]) plate(x, y, -39.65);
      wall(1, 1.2, 6, -16, -14); wall(1, 2.6, 6, 16, -14);
      movables([[-2, 2, 0.4, 10], [0, 2, 0.4, 10], [2, 2, 0.4, 10], [-4, -4, 0.8, 60], [4, -4, 1.1, 200], [-10, -8, 0.6, 25], [-10, -8.9, 0.6, 25]]);
      dummies([[-8, -20, 3, 1, []], [8, -24, 2, 1.4, []]]);
      break;
    case 'detectar':
      for (const [x, z, w] of [[-9, -4, 7], [3, -8, 9], [-3, -18, 6], [11, -20, 7], [-12, -30, 8], [4, -34, 10]]) wall(w, 3.2, 0.5, x, z);
      wall(0.5, 3.2, 12, -17, -16); wall(0.5, 3.2, 12, 17, -26);
      wall(4, 3.2, 4, 9, -2, MAT.WOOD);
      dummies([[-9, -7, 2.5, 0.9, ['pewter']], [3, -11, 3.5, 1.3, ['steel', 'iron']], [-3, -21, 2, 0.8, ['copper']],
        [11, -23, 2.5, 1, ['zinc']], [-12, -33, 3, 1.1, ['brass']], [4, -38, 4, 1.5, ['tin', 'pewter']], [9, -5.5, 1, 0.3, ['bronze']]]);
      lamps([[0, 2], [-14, -12], [14, -12]]);
      break;
    case 'sigilo': {
      for (const [x, z, w] of [[-5, 0, 6], [6, -7, 7], [-8, -15, 7], [3, -22, 5], [10, -30, 6], [-5, -34, 8]]) wall(w, 2.4, 0.5, x, z);
      for (const [x, z] of [[2, -2], [-2, -11], [9, -17], [-11, -24], [0, -29], [4, -40]]) box(1.2, 1.1, 1.2, MAT.WOOD, x, z);
      wall(0.5, 3, 54, -16, -23); wall(0.5, 3, 54, 16, -23);
      dummies([[-2, -5, 7, 1.2, [], true], [2, -19, 9, 1.5, [], true], [-3, -38, 8, 1.8, [], true]]);
      const gold = new THREE.MeshStandardMaterial({ color: 0xe0b050, emissive: 0x8a6420 });
      goal = mesh(new THREE.TorusGeometry(1, 0.08, 8, 32).rotateX(Math.PI / 2), gold, GOAL[0], 0.1, GOAL[1]);
      break;
    }
    case 'parkour':
      meshes.push(...createYard(scene, flat, [-20, -6]));
      [0.45, 0.7, 0.95, 1.25, 0.9, 0.6].forEach((h, i) => box(4, h, 0.6, MAT.WOOD, 0, 2 - i * 5.5));   // vallas
      box(4, 1.8, 3, MAT.STONE, 7, 0); box(4, 2.8, 3, MAT.STONE, 7, -7); box(4, 3.6, 3, MAT.STONE, 7, -14);   // para trepar
      wall(8, 8, 0.8, 7, -24);                                   // demasiado alta: unos pasos y resbala
      wall(14, 3.2, 1.5, 18, -8);                                // un borde largo para desplazarse colgado
      wall(0.6, 7, 12, -6, -30); wall(0.6, 7, 12, -9, -30);      // pasillo para rebotar de pared a pared
      for (const z of [-30, -35]) { box(4, 0.4, 0.4, MAT.WOOD, 0, z - 8, { y: 1.25, sink: 0 }); box(0.3, 1.25, 0.4, MAT.WOOD, -2.15, z - 8); box(0.3, 1.25, 0.4, MAT.WOOD, 2.15, z - 8); }
      for (let i = 0; i < 6; i++) box(2.5, 0.5 + i * 0.5, 2.5, MAT.STONE, 18, -18 - i * 3.4);   // escalones de azotea en azotea
      break;
    case 'lanzamiento':
      for (const [x, y, z] of [[-3, 1.4, 4], [3, 1.4, 0], [0, 3, -6], [-8, 2, -10], [8, 5, -12], [0, 7, -22]]) target(x, y, z);
      wall(24, 4, 0.6, 0, -30);
      box(1, 1, 1, MAT.WOOD, -4, 6); box(3, 1.2, 0.5, MAT.STONE, 5, 7);
      movables([[-12, -4, 0.4, 10], [-12, -4.8, 0.4, 10], [12, -4, 0.8, 60]]);
      dummies([[-6, -17, 5, 1.6, []], [7, -26, 4, 2.4, []], [0, -3, 1, 0, []]]);
      break;
    case 'balanceo': {
      swings([[0, -2], [0, -17], [0, -32], [0, -47], [0, -62], [0, -77]]);
      swings([[22, -6], [18, -20], [24, -34], [18, -49], [22, -64]], 18);
      for (let i = 0; i < 5; i++) ring(-20 + (i % 2) * 5, 9 + i * 2, -4 - i * 14);
      wall(6, 5, 6, -14, 6); wall(6, 9, 6, 12, -90);
      break;
    }
    case 'vuelo': {
      for (const [x, z, w, h] of [[-14, -10, 6, 8], [13, -18, 5, 14], [-20, -36, 7, 20], [6, -44, 6, 26], [24, -56, 8, 12], [-8, -66, 6, 32], [14, -82, 7, 22]]) {
        wall(w, h, w, x, z, MAT.STONE);
        plate(x, h * 0.6, z + w / 2 + 0.05);
        anchor(x, h + 0.2, z, 'techo');
      }
      for (const [x, y, z] of [[0, 8, -16], [-4, 16, -34], [18, 22, -34], [2, 30, -58], [-18, 24, -80]]) ring(x, y, z);
      lamps([[-5, 2], [5, 2], [0, -26], [-14, -50], [16, -70]]);
      break;
    }
    case 'prueba-peltre': case 'prueba-estano': case 'prueba-cinc': case 'prueba-laton': case 'prueba-cobre': case 'prueba-bronce':
      lamps([[-8, 4], [8, 4]]);   // (piso libre: los soldados los pone main.js con PROBE)
      break;
    case 'prueba-mapa':   // LG15: paredes entre vos y la gente: unos a la vista, otros tapados
      wall(10, 4, 0.8, -6, 0); wall(0.8, 4, 8, 3, -4); wall(24, 5, 0.8, 0, -7.5);   // (los soldados quedan en z -4 a -11; los alománticos, en -10 a -13)
      lamps([[-8, 6], [8, 6]]);
      break;
    case 'prueba-luz':   // FG6
      wall(14, 5, 0.8, 0, -10); wall(0.8, 5, 12, -7, -4); wall(0.8, 3, 6, 7, -7);   // un rincón en L y un muro bajo
      box(1.2, 1.2, 1.2, MAT.WOOD, -5.6, -8.6); box(1.2, 1.2, 1.2, MAT.WOOD, -4.3, -8.8); box(1, 1, 1, MAT.WOOD, -5.5, -8.7, { y: 1.2, sink: 0 });   // cajas en el rincón
      box(1.5, 0.8, 1.5, MAT.WOOD, 2, -4);   // una caja sola en el piso
      for (const x of [-3, 0, 3]) box(0.7, 4.2, 0.7, MAT.STONE, x, -6.5);   // columnas
      for (let i = 0; i < 5; i++) box(3, 0.3 * (i + 1), 0.8, MAT.STONE, 4.5, -1.5 - i * 0.8);   // escalones
      box(3, 0.6, 3, MAT.STONE, -2, 2); box(1, 2.6, 1, MAT.STONE, -2, 2, { y: 0.6, sink: 0 });   // un pedestal con un pilar
      lamps([[-3, 3], [6, -3]]);
      break;
    default:
      throw new Error(`sala desconocida: ${id}`);
  }

  // el cono de lo que ve cada guardia, en el piso
  const guards = people.filter((p) => p.seeker).map((person) => {
    const cone = new THREE.Mesh(new THREE.CircleGeometry(GUARD.SEE, 32, -GUARD.ANGLE, GUARD.ANGLE * 2).rotateX(-Math.PI / 2), softCone());
    cone.userData.noMap = true;
    scene.add(cone);
    return { person, cone, facing: new THREE.Vector3(1, 0, 0), last: person.position.clone() };
  });

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);max-width:min(620px,70vw);text-align:center;'
    + 'font:13px system-ui,sans-serif;color:#f0e6d8;background:rgba(0,0,0,.5);padding:6px 12px;border-radius:4px;pointer-events:none';
  const name = ROOMS.find(([k]) => k === id)[1];
  panel.innerHTML = `<b>Sala: ${name}</b> <span style="opacity:.6">(Esc: cambiar)</span><div style="opacity:.85">${TEXT[id]}</div><div></div>`;
  document.body.appendChild(panel);
  let shown = '';
  const say = (text) => { if (text !== shown) panel.lastChild.textContent = shown = text; };

  const eye = new THREE.Vector3(), to = new THREE.Vector3(), home = new THREE.Vector3(0, 0.05, 10);
  const state = { alert: 0, caught: 0, arrived: 0, hits: 0 };

  /** Lo que ven y huelen los guardias; a la alerta llena, volvés a la entrada. */
  function sneak(dt, player, metals) {
    const body = player.ctl.position, low = player.ctl.crouched;
    const burning = metals.burningMetals(), smelly = !burning.includes('copper') && burning.length > 0;
    let rate = 0;
    for (const g of guards) {
      const p = g.person.position;
      to.subVectors(p, g.last).setY(0);
      if (to.lengthSq() > 1e-6) g.facing.lerp(to.normalize(), Math.min(dt * 6, 1)).normalize();
      g.last.copy(p);
      g.cone.position.set(p.x, 0.04, p.z);
      g.cone.rotation.y = Math.atan2(-g.facing.z, g.facing.x);
      g.cone.scale.setScalar(low ? GUARD.SEE_LOW / GUARD.SEE : 1);
      eye.copy(p).y += 1.55;
      to.copy(body).setY(body.y + (low ? 0.7 : 1.3)).sub(eye);
      const far = to.length();
      const flatTo = Math.hypot(to.x, to.z) || 1;
      const sees = far < (low ? GUARD.SEE_LOW : GUARD.SEE) && Math.acos(THREE.MathUtils.clamp((to.x * g.facing.x + to.z * g.facing.z) / flatTo, -1, 1)) < GUARD.ANGLE
        && !player.ctl.cast(eye, to.normalize(), far - 0.4);
      rate = Math.max(rate, sees ? GUARD.SEEN : smelly && p.distanceTo(body) < GUARD.SMELL ? GUARD.SMELLED : 0);
      g.cone.material.color.set(sees ? 0xff4030 : 0xffd070);
    }
    state.alert = THREE.MathUtils.clamp(state.alert + dt * (rate || -GUARD.CALM), 0, 1);
    const there = Math.hypot(body.x - GOAL[0], body.z - GOAL[1]) < 1.3;
    if (state.alert >= 1 || there) {
      if (there) state.arrived++; else state.caught++;
      state.alert = 0;
      player.ctl.position.copy(home); player.ctl.velocity.set(0, 0, 0);
    }
    say(`Alerta ${Math.round(state.alert * 100)}% · te descubrieron ${state.caught} · llegaste ${state.arrived}`);
    if (goal) goal.rotation.y += dt;
  }

  return {
    id, meshes, solids, people, state, targets, crates, guards,
    get pieces() { return pieces; },
    start: [0, 10], burn: BURN[id] ?? [],
    update(dt, { player, metals, coins, registry: reg }) {
      metals.refillAll();   // (en las salas se practica sin quedarse sin metal ni monedas)
      if (coins.held < 100) coins.held = 1000;
      if (guards.length && dt > 0) sneak(dt, player, metals);
      if (!targets.length) return;
      for (const coin of reg.list('coin')) {
        const t = targets.find((x) => !x.hit && x.at.distanceTo(coin.position) < 0.65);
        if (!t) continue;
        t.hit = true; state.hits++;
        t.face.color.set(0xe0b050); t.face.emissive.set(0x6a4a10);
      }
      if (state.hits === targets.length) { for (const t of targets) { t.hit = false; t.face.color.set(0x8f2f22); t.face.emissive.set(0); } state.hits = 0; state.arrived++; }
      say(`Blancos ${state.hits}/${targets.length} · rondas ${state.arrived}`);
    },
    draw() { for (const d of draws) d(); },
  };
}
