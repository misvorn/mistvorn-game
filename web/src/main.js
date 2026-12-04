// La página: arma lo que se dibuja y corre el único bucle. Cada cuadro: el reloj avanza, el mundo se mueve con su dt,
// y se dibuja. Por ahora hay cielo, sol y el suelo de Luthadel con cámara libre; lo demás se suma en las tareas
// siguientes (docs/migracion-web.md).
//   ?hora= ?clima= ?niebla= ?bruma=0   la hora, el clima y la niebla (W8, ver world/weather.js; T, Y y U los cambian)
//   (sin banderas: el monigote como jugador en un patio de prueba, W13; ver character/player.js)
//   ?en=x,z        el jugador aparece ahí (el panel de pruebas, P, lo usa)
//   ?libre         la cámara libre en vez del jugador
//   ?cam=x,z,alto,mirax,miraz   la cámara libre, mirando desde ahí al empezar
//   ?crater        cava un cráter de prueba en la Plaza Central (C cava donde mira la cámara)
//   ?lag=ms        gasta tantos ms por cuadro, para probar la calidad automática como en una máquina lenta
//   ?demo=cajas    500 cajas con la física de destrucción (W4)
//   ?demo=muro     un muro de piedra soldado que se derrumba siguiendo la carga (W5)
//   ?demo=materiales  una muestra de cada material pintado (W7)
//   ?demo=monigote  el monigote anda, corre y salta con su animación procedural
//   acero (F1) o hierro (F2) encendido: mantené clic para empujar o tirar del metal de la mira (con los dos: izquierdo tira,
//   derecho empuja); doble Espacio con acero: salto de acero (W18)
//   clic derecho (sin acero ni hierro) o G: tira una moneda (se clava en lo que toca); H suelta una a los pies; pasar cerca la recoge (W17)
//   ?fisica: piezas despiertas de metal (reja, puerta, carro) que el acero y el hierro mueven, y un muro viejo que se cae (W19, WebGPU)
//   peltre (F3), estaño (F8), bronce (F7) y cobre (F6) hacen lo suyo solo por estar encendidos (W20); ?gente: monigotes de prueba
//   ?metales=lleno|poco|nada   reservas al empezar (W16: poco = 12 %, para ver titilar y acabarse un metal)
import * as THREE from 'three';
import { flags } from './flags.js';
import { createClock } from './clock.js';
import { createQuality } from './quality.js';
import { createStats } from './stats.js';
import { createPhysics, missing } from './physics/physics.js';
import { createBoxes } from './demos/boxes.js';
import { createWall } from './demos/wall.js';
import { createSwatches } from './demos/swatches.js';
import { createMonigote } from './demos/monigote.js';
import { createTerrain } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createFreeCam } from './freecam.js';
import { createPlayer } from './character/player.js';
import { createYard } from './world/yard.js';
import { createTasksPanel } from './tasks-panel.js';
import { createAllomancy } from './allomancy/allomancy.js';
import { createMetalKeys } from './allomancy/metal-keys.js';
import { createMetalList } from './ui/metal-list.js';
import { createMetalRegistry } from './allomancy/metal-registry.js';
import { createCoins } from './allomancy/coins.js';
import { createCoinCounter } from './ui/coin-counter.js';
import { createTargetHud } from './ui/target-hud.js';
import { createSteelIron } from './allomancy/steel-iron.js';
import { createMetalPieces } from './world/metal-pieces.js';
import { createMetalProps } from './world/metal-props.js';
import { createSenses } from './allomancy/senses.js';
import { createDummies } from './world/dummies.js';
import { createSky } from './world/sky.js';
import { createWeather } from './world/weather.js';
import { paint, createPaint } from './paint.js';
import { createPost } from './post.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false; // (se cuenta el cuadro entero, con las pasadas de post.js; frame() lo pone a cero)
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000);
camera.position.set(0, 6, 18);

// El sol (o la luna) y la luz de ambiente; sus colores, el cielo y la niebla los pone weather.js según hora y clima.
const sun = new THREE.DirectionalLight();
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 200 });
const ambient = new THREE.HemisphereLight();
scene.add(sun, sun.target, ambient);
const sky = createSky(scene);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), createPaint()); // (tierra: sin aMat es 0)
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
// (provisorio: algo que tire sombra, hasta que haya ciudad)
const pillar = new THREE.Mesh(new THREE.BoxGeometry(2, 8, 2), new THREE.MeshLambertMaterial({ color: 0x8a7a68 }));
pillar.position.y = 4;
pillar.castShadow = true;
scene.add(pillar);

const quality = createQuality();
quality.onChange((set) => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, set.ratio) * set.scale);
  sun.shadow.mapSize.set(set.shadow, set.shadow);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  renderer.shadowMap.needsUpdate = true;
});
const stats = createStats(renderer, quality);
const weather = createWeather({ scene, sun, ambient, sky, renderer });
const post = createPost(renderer, quality);

/** Un aviso al pie de la pantalla (por ahora: por qué no hay destrucción). */
function say(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);font:14px system-ui,sans-serif;'
    + 'color:#f0e6d8;background:rgba(0,0,0,.55);padding:6px 12px;border-radius:4px;pointer-events:none';
  document.body.appendChild(el);
}

// Las demos de la física: cada una arma lo suyo y se mueve con update(dt) y draw().
const DEMOS = { cajas: createBoxes, muro: createWall };
const makeDemo = DEMOS[flags.get('demo')];
// W19: ?fisica también despierta la física en el mundo del jugador (reja, puerta, carro y un muro que se cae)
const wantPieces = flags.has('fisica') && !flags.has('demo') && !['libre', 'cam', 'crater'].some((f) => flags.has(f));
const physics = makeDemo || wantPieces ? await createPhysics() : null;
const demo = physics && makeDemo ? makeDemo(physics, scene, camera)
  : flags.get('demo') === 'materiales' ? createSwatches(scene) : flags.get('demo') === 'monigote' ? createMonigote(scene) : null;
if (makeDemo && !physics) say(`Sin destrucción: ${missing}`);
if (flags.get('demo') !== 'cajas') pillar.visible = false; // (solo las cajas lo usan)

// Sin demo, el suelo de Luthadel (W6) y el jugador al sur de la Plaza Central mirando a Kredik Shaw, con el patio de
// prueba adelante; con ?libre o ?cam, la cámara libre.
const terrain = flags.has('demo') ? null : createTerrain(scene);
const free = flags.has('libre') || flags.has('cam') || flags.has('crater');
const freecam = terrain && free && createFreeCam(camera, renderer.domElement, terrain.heightAt);
let player = null;
// W17–W18: el registro de metales (monedas, faroles) que el acero y el hierro empujan y tiran
const registry = terrain && !free ? createMetalRegistry() : null;
if (terrain && !free) {
  const meshes = createYard(scene, terrain.heightAt, [0, 34]);
  meshes.push(...createMetalProps(scene, terrain.heightAt, registry));   // W18: faroles de hierro (anclas fijas)
  const [sx, sz] = (flags.get('en') ?? '0,44').split(',').map(Number);
  player = createPlayer({ scene, camera, canvas: renderer.domElement, heightAt: terrain.heightAt, meshes,
    start: new THREE.Vector3(sx, terrain.heightAt(sx, sz), sz) });
}
// W16: los 8 metales del jugador (F1 a F9 sin F4; doble toque y mantener aviva; N apaga todo) y su lista a la izquierda
let metals = null, metalList = null;
if (player) {
  metals = player.allomancy = createAllomancy();
  const start = { poco: 0.12, nada: 0 }[flags.get('metales')];
  if (start != null) for (const m in metals.reserve) metals.reserve[m] = metals.maxReserve(m) * start;
  const keys = player.metalKeys = createMetalKeys(metals);
  keys.attach();
  metalList = createMetalList(metals, keys, { canvas: renderer.domElement });
}
// W17: las monedas (clic derecho o G tira, H suelta una a los pies) y el registro de metales que W18 va a empujar y tirar
let coins = null, coinCounter = null, steel = null;
if (player) {
  coins = createCoins({ camera, player, heightAt: terrain.heightAt, registry, scene, canvas: renderer.domElement });
  coinCounter = createCoinCounter(coins);
  // W18: empujar (acero) y tirar (hierro) con los clics; doble Espacio con acero: salto de acero
  steel = createSteelIron({ player, camera, allomancy: metals, registry, coins, heightAt: terrain.heightAt, scene, canvas: renderer.domElement });
  coins.clickThrows = () => metals.strength('steel') <= 0 && metals.strength('iron') <= 0;   // (con acero o hierro, los clics son suyos)
}
const targetHud = player ? createTargetHud({ camera, steel, coins }) : null;
// W19: piezas despiertas de metal (con ?fisica y WebGPU): el acero y el hierro las mueven con impulsos
const pieces = player && physics && wantPieces ? createMetalPieces({ world: physics, scene, heightAt: terrain.heightAt, registry }) : null;
if (wantPieces && !physics) say(`Sin piezas despiertas: ${missing}`);
// W20: peltre, estaño, bronce y cobre (y con ?gente, monigotes a quienes sentir)
const people = player && flags.has('gente') ? createDummies({ scene, heightAt: terrain.heightAt }) : [];
const senses = player ? createSenses({ player, camera, allomancy: metals, weather, scene, people }) : null;
if (terrain) {
  floor.visible = false;
  createWater(scene);
}
if (freecam) {
  // ?cam=x,z,alto,mirax,miraz: otro punto de vista (para las capturas), a `alto` m del suelo
  const [cx, cz, up, lx, lz] = (flags.get('cam') ?? '0,40,8,0,-60').split(',').map(Number);
  camera.position.set(cx, terrain.heightAt(cx, cz) + up, cz);
  camera.lookAt(lx, terrain.heightAt(lx, lz), lz);
  if (flags.has('crater')) terrain.dig(0, -10, 8, 4);
  // C: un cráter donde mira la cámara (hasta 300 m)
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyC') return;
    const p = camera.position.clone(), step = camera.getWorldDirection(new THREE.Vector3());
    for (let i = 0; i < 300; i++, p.add(step)) if (p.y < terrain.heightAt(p.x, p.z)) return terrain.dig(p.x, p.z, 6, 3);
  });
}
const lag = Number(flags.get('lag')) || 0;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = createClock();

/** Un cuadro: el mundo avanza `clock.dt` y se dibuja. */
function frame(real) {
  const t0 = performance.now();
  clock.tick(real);
  renderer.info.reset();
  while (performance.now() - t0 < lag) { /* ?lag: una máquina lenta */ }
  if (player) {
    steel.update(clock.dt);   // (antes que el jugador: su aceleración entra en este cuadro)
    for (const p of people) p.update(clock.dt);
    senses.update(clock.dt, clock.paused ? 0 : clock.real);
    player.update(clock.dt);
    metals.update(clock.paused ? 0 : clock.real);   // (tiempo real: si el mundo va más lento, las reservas no duran más)
    metalList.update(clock.real);
    coins.update(clock.dt);
    coinCounter.update();
    targetHud.update();
    terrain.follow(camera.position);
  } else if (freecam) {
    freecam.update(clock.dt);
    terrain.follow(camera.position);
  } else if (demo?.view) {
    demo.view(camera);
  } else {
    // (las demos: la cámara gira despacio alrededor del centro)
    const a = clock.time * 0.1;
    camera.position.set(Math.sin(a) * 18, 6, Math.cos(a) * 18);
    camera.lookAt(0, 1, 0);
  }
  weather.update(clock.time, camera, renderer.domElement.height);
  sky.bake(renderer, clock.time, clock.frame);
  if (demo) { demo.update(clock.dt); demo.draw(); }
  if (pieces) { pieces.update(clock.dt); pieces.draw(); }   // (después de steel.update: sus impulsos entran en este paso)
  if (clock.frame % quality.set.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  post.render(scene, camera);
  stats(clock.real, performance.now() - t0);
  if (real == null) quality.sample(clock.real * 1000);
}

// ?capture: nadie mueve el reloj salvo window.lab.step, así una captura sale igual siempre. Con física espera cada
// lectura de la GPU antes del cuadro siguiente, para que lo dibujado sea el paso de ese cuadro.
window.lab = {
  async step(dt = 1 / 60, n = 1) {
    for (let i = 0; i < n; i++) { frame(dt); if (physics) await physics.read(); }
    if (demo) { demo.draw(); renderer.info.reset(); post.render(scene, camera); }
  },
};
if (!flags.has('capture')) { renderer.setAnimationLoop(() => frame()); createTasksPanel({ metals }); }
if (flags.has('debug')) window.game = { renderer, scene, camera, clock, quality, physics, demo, terrain, weather, player, metals, metalList, registry, coins, steel, pieces, senses, people, paint, post };
