// La página: arma el mundo y corre el único bucle. Cada cuadro: el reloj avanza, el mundo se mueve con su dt y se
// dibuja. Hay una sola ruta (localhost:5173/): Luthadel con el jugador y las zonas de prueba (world/test-zones.js);
// Escape abre el panel del mundo (ui/world-panel.js): hora, clima, niebla, bruma, metales, ir a una zona, reiniciar.
// P abre las pruebas guiadas (tasks-panel.js).
//   T, Y y U cambian la hora, el clima y la niebla (W8). WASD, Shift esprinta, Bloq Mayús camina, Espacio salta, Alt agacha, doble toque de dirección rueda (W13–W14), V monigote/Vin (F1)
//   F1–F8: metales; doble toque y mantener aviva; N apaga todo (W16). Clic derecho o G tira una moneda; H suelta
//   una a los pies (W17). Acero (F1) Q empuja y hierro (F2) E tira (W18)
// Banderas para las pruebas sin pantalla (tools/), no son escenas para jugar:
//   ?q=low|medium|high  ?hora= ?clima= ?niebla= ?bruma=0  ?metales=lleno|poco|nada  ?en=x,z (dónde aparece el jugador)
//   ?capture&cam=x,z,alto,mirax,miraz   una vista fija sin jugador (capturas)
//   ?capture&demo=monigote   el recorrido fijo del monigote que mide tools/anim-check.mjs
//   ?lag=ms   gasta tantos ms por cuadro (la calidad automática en una máquina lenta)
import * as THREE from 'three';
import { flags } from './flags.js';
import { createClock } from './clock.js';
import { createQuality } from './quality.js';
import { createStats } from './stats.js';
import { createPhysics, missing } from './physics/physics.js';
import { createMonigote } from './character/monigote-route.js';
import { createTerrain } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createFreeCam } from './freecam.js';
import { createPlayer } from './character/player.js';
import { createYard } from './world/yard.js';
import { createWorldPanel } from './ui/world-panel.js';
import { createTasksPanel } from './tasks-panel.js';
import { createHouseRow, createPortico, ZONES } from './world/test-zones.js';
import { createBreakHouse } from './world/break-house.js';
import { createCity } from './world/city.js';
import { createPlaza } from './world/plaza.js';
import { createWall } from './world/wall.js';
import { createKredik } from './world/kredik.js';
import { createLandmarks } from './world/landmarks.js';
import { HILL } from './world/places.js';
import { createMarket } from './world/market.js';
import { createPit } from './world/pit.js';
import { createWorkshop } from './world/workshop.js';
import { createManor } from './world/manor.js';
import { createVillage } from './world/village.js';
import { createRegion } from './world/region.js';
import { createLife } from './world/life.js';
import { createTerris } from './world/terris.js';
import { TEST_AREA } from './world/city-plan.js';
import { createAllomancy } from './allomancy/allomancy.js';
import { METALS, METAL_IDS } from './allomancy/metals.js';
import { createNet } from './net.js';
import { createMetalKeys } from './allomancy/metal-keys.js';
import { createMetalList } from './ui/metal-list.js';
import { createMetalRegistry } from './allomancy/metal-registry.js';
import { createCoins } from './allomancy/coins.js';
import { createTargetHud } from './ui/target-hud.js';
import { createTargetFrame } from './ui/target-frame.js';
import { createSteelIron } from './allomancy/steel-iron.js';
import { createVfx } from './allomancy/vfx.js';
import { createSpeedMist } from './allomancy/speed-mist.js';
import { sfx } from './audio/sfx.js';
import { createFootsteps } from './audio/footsteps.js';
import { createCastSounds } from './audio/cast-sounds.js';
import { createAudition } from './audio/audition.js';
import { createSlots } from './progression/slots.js';
import { guardBrowserKeys } from './ui/browser-keys.js';
import { createProgression, SKILL_USE_XP } from './progression/progression.js';
import { createSave } from './progression/save.js';
import { createStats as createCharStats, PLAYER_BASE } from './character/stats.js';
import { createStatsWindow } from './ui/stats-window.js';
import { burnScale, reserveScale, SKILLS, isPaused, isAssignable, powerMass, equivLevel, find as findSkill } from './progression/skill-tree.js';
import { SKILL_POSES } from './character/skill-poses.js';
import { createMetalPieces } from './world/metal-pieces.js';
import { createBreach } from './world/breach.js';
import { createMetalProps, createSwingCourse, BARRIO_FAROLES } from './world/metal-props.js';
import { createSenses } from './allomancy/senses.js';
import { createVitals } from './character/vitals.js';
import { createAbilityBar } from './ui/ability-bar.js';
import { createPortrait } from './ui/portrait.js';
import { createDamageVignette } from './ui/damage-vignette.js';
import { createSkillWindow } from './ui/skill-window.js';
import { createTestPanel } from './ui/test-panel.js';
import { createVials } from './character/vials.js';
import { createInventoryWindow } from './ui/inventory-window.js';
import { createHudCorner } from './ui/hud-corner.js';
import { createEffects } from './ui/effects.js';
import { createCityMap } from './ui/city-map.js';
import { createMapMarks } from './ui/map-marks.js';
import { createRoom, ROOMS, PROBE, flat } from './world/rooms.js';
import { createDummies } from './world/dummies.js';
import { createGuard, VISION_VIEW } from './character/guard.js';
import { createKoloss, randomSize } from './character/koloss.js';
import { createArena, ARENA } from './world/arena.js';
import { createEncounter } from './encounter.js';
import { findLevel, LEVELS } from './levels/index.js';
import { createStage } from './levels/stage.js';
import { SCENES } from './levels/scenes.js';
import { createLevel } from './levels/level.js';
import { findChallenge } from './levels/challenges.js';
import { createChallengeMode, createRecords } from './levels/challenge-mode.js';
import { createChallengeHud } from './ui/challenge-hud.js';
import { createChallengeGhost } from './ui/challenge-ghost.js';   // LG12
import { showNoWebGPU } from './ui/no-webgpu.js';
import { createLevelCard } from './ui/level-card.js';
import { DIFFICULTY, setDifficulty, setNavigator, NPCS, SIGHT_VIEW } from './character/npc.js';
import { createNavigator, NAV } from './world/navmesh.js';
import { crowdFor } from './character/crowd.js';
import { NPC_EVENTS, announceIncoming } from './character/npc.js';
import { createHitPunch } from './character/hit-punch.js';
import { createMelee } from './character/melee.js';
import { createLockOn, blockSettings } from './character/lock-on.js';
import { createAim } from './allomancy/aim.js';
import { createSteelSkills } from './allomancy/steel-skills.js';
import { createPewterSkills } from './allomancy/pewter-skills.js';
import { createIronSkills } from './allomancy/iron-skills.js';
import { createTinSkills } from './allomancy/tin-skills.js';
import { createEmotions } from './allomancy/emotions.js';
import { createParty } from './character/party.js';
import { createBrassSkills } from './allomancy/brass-skills.js';
import { createCopperSkills } from './allomancy/copper-skills.js';
import { createZincSkills } from './allomancy/zinc-skills.js';
import { createBronzeSkills } from './allomancy/bronze-skills.js';
import { createAllomancer, KINDS } from './character/allomancer.js';
import { createSky } from './world/sky.js';
import { createWeather } from './world/weather.js';
import { paint, createPaint } from './paint.js';
import { createPost } from './post.js';

const renderer = new THREE.WebGLRenderer({ antialias: true,   // (FG5: bordes limpios cuando se dibuja directo, en baja)
  powerPreference: 'high-performance' });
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
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;   // (FG3: con el sol del lado bueno, sin esto las caras se rayan)
const ambient = new THREE.HemisphereLight();
scene.add(sun, sun.target, ambient);
const sky = createSky(scene);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), createPaint()); // (tierra: sin aMat es 0)
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const quality = createQuality();
quality.onChange((set) => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, set.ratio) * set.scale);
  sun.shadow.mapSize.set(set.shadow, set.shadow);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  renderer.shadowMap.needsUpdate = true;
});
const stats = createStats(renderer, quality, devInfo);
const weather = createWeather({ scene, sun, ambient, sky, renderer });
const post = createPost(renderer, quality);

/** Un aviso al pie de la pantalla (por ahora: por qué no hay destrucción). */
function say(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);font:14px system-ui,sans-serif;'
    + 'color:#f0e6d8;background:rgba(0,0,0,.55);padding:6px 12px;border-radius:4px;pointer-events:none';
  document.body.appendChild(el);
  return el;
}

// Solo para los chequeos: el recorrido fijo del monigote (?capture&demo=monigote) o una vista fija (?capture&cam=).
const lab = flags.has('capture');
const demo = lab && flags.get('demo') === 'monigote' ? createMonigote(scene) : null;
const free = lab && flags.has('cam');
const playing = !demo && !free;
// La física de destrucción (three-avbd, WebGPU): las piezas de metal, el muro viejo y el pórtico
const noGpu = flags.has('sinwebgpu');   // L93: simula un navegador sin WebGPU, para ver la pantalla
const physics = playing && !noGpu ? await createPhysics() : null;
// L93: sin WebGPU no se juega (decidido el 2026-12-07): una pantalla dice qué hacer y el juego no arranca
if (playing && !physics) { showNoWebGPU(noGpu ? 'simulado con ?sinwebgpu' : missing); await new Promise(() => {}); }

// ?sala=<id>: una sala de práctica (world/rooms.js) sobre piso plano, en lugar de Luthadel
// F35: o un nivel (levels/): ?sala=metal-acero&poder=min|max
const challengeDef = playing && flags.has('desafio') ? findChallenge(flags.get('sala') ?? flags.get('desafio')) : null;   // L92: ?sala=metal-acero&desafio (o ?desafio=metal-acero)
const levelDef = playing ? findLevel(challengeDef?.id ?? flags.get('sala')) : null;
const sala = levelDef ? levelDef.id : (playing && ROOMS.some(([id]) => id === flags.get('sala'))) ? flags.get('sala') : null;
for (const [k, v] of Object.entries(PROBE[sala] ?? {})) if (!flags.has(k)) flags.set(k, v);   // (G27: salas de prueba por metal)
// El suelo de Luthadel (W6) y el jugador al sur de la Plaza de la Fuente mirando a Kredik Shaw, entre las zonas de prueba
const terrain = demo ? null : sala ? { heightAt: flat, follow() {} } : createTerrain(scene);
if (terrain?.heightAt) weather.heightAt = terrain.heightAt;   // FG3
const city = terrain && !sala ? createCity({ scene, reserved: [TEST_AREA] }) : null;   // W22: las casas de Luthadel, por barrio y calle
const freecam = free && createFreeCam(camera, renderer.domElement, terrain.heightAt);
let player = null;
// W17–W18: el registro de metales (monedas, faroles) que el acero y el hierro empujan y tiran
const registry = playing ? createMetalRegistry() : null;
let houses = null, room = null;
// Los elementos de prueba (patio, pista de balanceo, pórtico, piezas de metal y monigotes) solo salen con ?capture (los
// chequeos) o en una prueba del panel P (?test=): en el juego no están
const encounterOn = playing && flags.has('encuentro');   // L52: el encuentro de referencia (también activa lo de ?test: sin progresión guardada, todos los metales)
const tests = flags.has('capture') || flags.has('test') || encounterOn;
const sandbox = (tests || !!sala) && (!flags.has('progreso') || !!levelDef);   // (L11: sin progresión guardada ni metales bloqueados; ?progreso la fuerza)
let progress = null, charStats = null, nav = null, kredik = null, landmarks = null, manor = null, region = null, life = null, terris = null;
/** F35: the place of a level, with the shape of a room. */
function buildLevel(def) {
  const s = createStage({ scene, registry, physics }), place = SCENES[def.scene](s, def.kind !== 'build'), built = s.build();
  floor.position.set(0, -0.06, -90);   // (the far ground, under the paving)
  return { ...built, ...place, meshes: [...built.meshes, ...(place.extra ?? [])], start: place.spots[0].from, people: [], update() {}, draw() {} };
}
if (playing) {
  let meshes, start;
  if (sala) {
    room = levelDef ? buildLevel(levelDef) : createRoom(sala, { scene, registry, physics });
    meshes = room.meshes;
    start = room.start;
  } else {
    meshes = tests ? [...createYard(scene, terrain.heightAt, [0, 34]), ...createSwingCourse(scene, terrain.heightAt, registry)] : [];
    meshes.push(...createMetalProps(scene, terrain.heightAt, registry));   // W18: faroles de hierro (anclas fijas)
    if (encounterOn) meshes.push(...createArena({ scene, heightAt: terrain.heightAt, registry }));   // L52: la arena del encuentro
    meshes.push(...createMetalProps(scene, terrain.heightAt, registry, BARRIO_FAROLES));   // L9: anclas para volar entre los techos del barrio
    houses = createHouseRow(scene, terrain.heightAt);   // W21: el barrio de casas
    meshes.push(houses);
    meshes.push(...createPlaza({ scene, heightAt: terrain.heightAt }));   // W23: la Plaza de la Fuente (L62: el patio, las cuatro fuentes y las gradas)
    meshes.push(...createWall({ scene, heightAt: terrain.heightAt }).meshes);   // W24: muralla, puertas y puentes
    kredik = createKredik({ scene, heightAt: terrain.heightAt, registry });
    meshes.push(...kredik.meshes);   // W25: Kredik Shaw, por fuera y por dentro (L62: sin murallas, con el bosque de agujas)
    landmarks = createLandmarks({ scene, heightAt: terrain.heightAt });
    meshes.push(...landmarks.meshes);   // L63: torreones, cantones, guarnición, muelles…
    meshes.push(...createMarket({ scene, heightAt: terrain.heightAt }), ...createPit({ scene, heightAt: terrain.heightAt }));   // W26: el mercado (L63: el skaa, al sur) y el foso de ceniza
    meshes.push(...createWorkshop({ scene, terrain }).meshes);   // W27a: el taller de Clubs con sótano
    manor = createManor({ scene, heightAt: terrain.heightAt });
    meshes.push(...manor.meshes, ...createVillage({ scene, heightAt: terrain.heightAt }).meshes);   // W27b: la mansión Venture y la aldea del sur
    region = createRegion({ scene, heightAt: terrain.heightAt, registry });   // L66: las afueras (calzada, Fellise, Pozos de Hathsin, plantaciones)
    meshes.push(...region.meshes);
    terris = createTerris({ scene, heightAt: terrain.heightAt, region });   // L68: Terris, bloqueada
    meshes.push(...terris.meshes);
    life = createLife({ scene, heightAt: terrain.heightAt, region, weather, player: { get ctl() { return player?.ctl; } }, kredik });   // L67: plantas, animales, espectros, ashmounts y sonido
    start = [0, 44];
    // con ?test y enemigos pedidos (?soldados, ?alomanticos), la pelea es en el lado este de la plaza, despejado: en el
    // patio de pruebas de movimiento (z ≈ 34) aparecían entre columnas y escaleras (los chequeos usan ?capture y siguen ahí)
    if (flags.has('test') && !flags.has('capture') && (flags.has('soldados') || flags.has('alomanticos') || flags.has('koloss'))) start = [40, 62];
    if (encounterOn) start = ARENA.start;   // L52
  }
  const [sx, sz] = flags.get('en')?.split(',').map(Number) ?? start;
  player = createPlayer({ scene, camera, canvas: renderer.domElement, heightAt: terrain.heightAt, meshes,
    water: sala ? () => null : null, dry: terrain.inHole,
    // (L62: Kredik Shaw está al este; en los chequeos, mirando al norte como siempre)
    yaw: sala || lab ? 0 : Math.atan2(-(HILL[0] - sx), -(HILL[1] - sz)),
    start: new THREE.Vector3(sx, terrain.heightAt(sx, sz) + (Number(flags.get('alto')) || 0), sz) });
  nav = createNavigator({ heightAt: terrain.heightAt, meshes });   // FL2: la navmesh de los NPC (se genera cuando hay uno)
  setNavigator(nav);
  kredik?.attach(player.ctl);   // L64: el vitral y la pared del Pozo, que se sacan en juego
  weather.player = player.ctl.position;   // FG7: la bruma se abre alrededor de Vin
  const thrown = Number(flags.get('lanzado')) || 0;   // (pruebas: salir lanzado hacia el norte a esa velocidad)
  if (thrown) player.ctl.launch(new THREE.Vector3(0, 5, -thrown));
}
// en las salas, sin niebla ni bruma de entrada (se ve toda la sala; el panel las vuelve a poner)
if (sala) { Object.assign(weather.state, { fog: flags.get('niebla') ?? 'ninguna', mist: false, ...room.weather }); weather.apply(); }
// W16: los 8 metales del jugador (F1 a F8; doble toque y mantener aviva; N apaga todo) y su lista a la izquierda
let metals = null, metalList = null;
if (player) {
  // L11: la progresión de Godot (nivel, puntos, ranuras). Solo se aprende a quemar un metal con puntos en sus poderes, y
  // su nivel escala consumo y reserva. En los chequeos, las pruebas del panel P y las salas no se guarda ni limita nada.
  progress = sandbox ? createProgression({ storage: null }) : createProgression();
  charStats = createCharStats({ base: PLAYER_BASE, points: progress.statLevel });   // L69: stats del jugador (pozo de stat de la progresión)
  metals = player.allomancy = sandbox ? createAllomancy()
    : createAllomancy({ canBurn: (m) => progress.metalLevel(m) > 0, metalLevel: progress.metalLevel, burnScale, reserveScale });
  if (!sandbox) metals.refillAll();   // (la reserva arranca llena con la escala del nivel)
  // ?probar=peltre[,hierro…]: para probar a mano, sube de nivel, aprende todas las de esos metales y pone las activas en
  // las ranuras (1-5, R, F, Z, X, C, en orden). LG4: también una habilidad sola por su id (?probar=iron_well): solo esa.
  if (flags.get('probar')) {
    const ES = { acero: 'steel', hierro: 'iron', peltre: 'pewter', estaño: 'tin', cinc: 'zinc', zinc: 'zinc', latón: 'brass', cobre: 'copper', bronce: 'bronze' };
    const wanted = flags.get('probar').split(',').map((m) => ES[m.trim().toLowerCase()] ?? m.trim());
    const learn = SKILLS.filter((s) => (wanted.includes(s.metal) || wanted.includes(s.id)) && !isPaused(s.id));
    progress.levelUp(learn.length + 10);
    for (const s of learn) progress.skills[s.id] = Math.max(progress.skillLevel(s.id), 1);
    learn.filter((s) => isAssignable(s.id)).slice(0, 10).forEach((s, i) => progress.assignToSlot(s.id, i));
  }
  const start = { poco: 0.12, nada: 0 }[flags.get('metales')];
  if (start != null) for (const m in metals.reserve) metals.reserve[m] = metals.maxReserve(m) * start;
  const keys = player.metalKeys = createMetalKeys(metals);
  keys.attach();
  metalList = createMetalList(metals, keys, { canvas: renderer.domElement });
}
// W17: las monedas (clic derecho tira, H suelta una a los pies) y el registro de metales que W18 va a empujar y tirar
let coins = null, steel = null, slots = null, vfx = null, speedMist = null;
if (player) {
  coins = createCoins({ camera, player, heightAt: terrain.heightAt, registry, scene, canvas: renderer.domElement });
  // W18: empujar (acero, Q) y tirar (hierro, E) (L44: sin el salto de acero del doble Espacio)
  steel = createSteelIron({ player, camera, allomancy: metals, registry, coins, heightAt: terrain.heightAt, scene, canvas: renderer.domElement,
    powerOf: (name) => { const id = name === 'push' ? 'steel_light_push' : 'iron_pull'; return powerMass(equivLevel(id, Math.max(progress.effectiveLevel(id), 1))); } });
  vfx = createVfx({ scene, air: post.air, camera, player, allomancy: metals, steel, coins });   // G4: ondas y bruma de los poderes
  speedMist = createSpeedMist({ scene, camera, ctl: player.ctl, quality });   // FG8: que la velocidad se vea
  vfx.quality = quality;   // FG10
  // L13: cada tecla usa la habilidad de su ranura (o la moneda, con su tecla). Usar una da un poco de experiencia
  // (L11, provisorio hasta que haya combate y misiones). Cada una enciende y apaga su metal sola (L14).
  slots = createSlots({ progress, allomancy: metals, canvas: renderer.domElement, now: () => clock.time });
  slots.handle('steel_light_push', { press: () => { steel.press('push'); return true; }, release: () => steel.release('push') });
  slots.handle('iron_pull', { press: () => { steel.pullKey(true); return true; }, release: () => steel.pullKey(false) });
  // L24: la moneda sale y el acero la empuja mientras se mantiene; contra el piso o una pared te empuja a vos. L43: sale
  // de la mano y se acelera mientras mantenés; al soltar deja de empujarse y cae (coins.release).
  let shot = null;
  slots.handle('steel_combat_coin', {
    press: () => { shot = coins.throw(); if (shot) steel.pushCoin(shot); return !!shot; },
    release: () => { steel.release('push'); coins.release(shot); shot = null; },   // (L43: deja de acelerarla y cae)
    cooldown: coins.anchorCooldown,
  });
  // L43: si se corta el lazo del empuje (lejos, algo en el medio), se suelta el poder y el acero que encendió
  slots.downed = () => player.down;   // L48: caído no usa habilidades ni monedas
  steel.onLost = (name) => { if (name === 'push') { slots.end('steel_combat_coin'); slots.end('steel_light_push'); } };
  slots.on('cast:start', () => progress.addXp(SKILL_USE_XP));
  const AT_ONE = new Set(['tin_mark', 'iron_claw', 'iron_snatch', 'zinc_discord', 'zinc_contagion', 'zinc_burst', 'brass_calm', 'brass_dishearten', 'brass_yield', 'bronze_probe']);
  // F14-F20: the gesture of the powers of the other metals, once their logic casts them (steel times its own)
  slots.on('cast:start', ({ skill_id }) => {
    if (skill_id.startsWith('steel_') || !player) return;
    const at = AT_ONE.has(skill_id) ? aim.target : null;   // (F34: at the one it goes to)
    player.skill(skill_id, at ? at.position.clone().setY(at.position.y + 1.2) : player.position.clone().add({ x: -Math.sin(player.look.y) * 5, y: 1.3, z: -Math.cos(player.look.y) * 5 }));
  });
  slots.on('cast:end', ({ skill_id }) => { if (skill_id === 'iron_coin_magnet') player?.releaseGesture(skill_id); });   // (LF10: held as long as the key)
}
// F34: un solo apuntado para la moneda, los poderes y la mira (aim.js); lo que se ve marcado es a quién va
// (nunca los tuyos, los domados ni los que se rindieron)
const foes = () => people.filter((p) => p.takeHit && !p.tamed && !p.surrendered && !party?.isMember(p));
const aim = player ? createAim({ camera, player, locked: () => lockOn?.target ?? null, wall: (from, dir, far) => (coins ? coins.castWorld(from, dir, far) : player.ctl.cast(from, dir, far)),
  targets: () => foes() }) : null;
if (coins) coins.assist = (start, speed) => aim.shot(start, speed);
SIGHT_VIEW.through = () => !!metals?.isBurning('tin'); SIGHT_VIEW.camera = camera;
VISION_VIEW.show = () => !!sala || !!metals?.isBurning('tin');   // FE1: hacia dónde ve cada guardia: en las salas, o con estaño   // L87: con estaño ves la sospecha de los guardias a través de las paredes
const targetHud = player ? createTargetHud({ camera, steel, coins, aim, slots, progress, player, now: () => clock.time }) : null;
// W19: piezas despiertas de metal (WebGPU): el acero y el hierro las mueven con impulsos; en la misma losa, el pórtico (W5)
const pieces = sala ? room.pieces : player && physics && tests ? createMetalPieces({ world: physics, scene, heightAt: terrain.heightAt, registry }) : null;
const portico = pieces && !sala ? createPortico({ world: physics, scene, heightAt: terrain.heightAt, registry }) : null;
// la casa que se rompe (G3); con ?test, la B le tira una bala de cañón desde la cámara a un punto al azar de la casa
const breakHouse = portico ? createBreakHouse({ world: physics, scene, heightAt: terrain.heightAt }) : null;
// L9: el muro viejo del callejón del barrio, con su carro y los cajones (en el juego, no solo en las pruebas).
// Se crea después de las demás: creado antes, su muro quedaba irrompible (agregar uniones después de armarlo parece
// borrarle el armado en la GPU).
if (vfx) { vfx.paved = terrain.paved; vfx.onSlam = (at, radius) => breakHouse?.crackAt(at, radius); }   // LG2: el golpe al piso del koloss
const breach = player && physics && !sala ? createBreach({ world: physics, scene, heightAt: terrain.heightAt, registry }) : null;
// Todas las estructuras se asientan juntas: cada asentamiento baja y sube la gravedad del mundo entero, y uno que
// corre después sacude a las que ya están armadas (el pórtico perdía 32 soldaduras en pie).
const settling = [breach, portico, breakHouse].filter(Boolean);
while (!settling.map((x) => x.structure.settle(6)).every(Boolean)) await physics.read();
for (const x of settling) await x.settle();   // (ya armadas: solo lo que cada una anota después)
if (tests && !sala) {
  const note = (text) => { const el = say(text); setTimeout(() => el.remove(), 3000); };
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyB' || e.repeat) return;
    if (!breakHouse) return note('La casa que se rompe necesita la física (WebGPU)');
    const from = camera.getWorldPosition(new THREE.Vector3());
    if (from.distanceTo(breakHouse.center) > 45) return note('B: acercate a la casa que se rompe (Escape → Ir a)');
    const to = breakHouse.center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4));
    breakHouse.fire(from.clone().addScaledVector(to.clone().sub(from).normalize(), 2), to);
  });
}
if (sala) player.ctl.setSolids(room.solids);
else if (breach) player.ctl.setSolids([...breach.solids, ...(pieces ? [...pieces.solids, ...portico.solids, ...(breakHouse?.solids ?? [])] : [])]);
// al entrar a una sala, sus metales ya encendidos
for (const m of room?.burn ?? []) metals.toggleBurn(m);
// W20: peltre, estaño, bronce y cobre, y monigotes a quienes sentir
const people = sala ? room.people : player && tests ? createDummies({ scene, heightAt: terrain.heightAt }) : [];
// L74: el grupo (el jugador y sus aliados; en solo, él)
const party = player ? createParty({ player, npcs: () => people }) : null;
const senses = player ? createSenses({ player, camera, allomancy: metals, weather, scene, people }) : null;
if (senses && vfx) senses.onPulse = (person, metal, tint) => vfx.sensePulse(person, tint);   // G24: el bronce siente siluetas, no esferas
// L15: vida y resistencia (como en Godot, con más resistencia); muerto, sin control hasta volver al inicio
const vitals = player ? createVitals({ allomancy: metals, progress, senses }) : null;
if (metalList && senses) metalList.drag = () => senses.drag;
// L27: soldados de prueba (el guardia de Godot) un poco adelante de donde empezás, solo si se piden: ?soldados=N (3 sin
// número). L56: jugando sin parámetros, Luthadel no tiene nada de prueba.
const soldiers = [];
// L28: el cuerpo a cuerpo (clic izquierdo pega; F32: guardia y parry con el Lateral 1 del mouse, se elige en Opciones)
const melee = player && vitals ? createMelee({ player, vitals, scene, targets: () => people.filter((p) => p.takeHit) }) : null;
if (melee) {
  const canvas = renderer.domElement;
  canvas.addEventListener('mousedown', (e) => { if (e.button === 0 && document.pointerLockElement === canvas) melee.attack(); });
  const playing = () => document.pointerLockElement === canvas;
  canvas.addEventListener('mousedown', (e) => { if (e.button > 2) { e.preventDefault(); if (`Mouse${e.button}` === blockSettings.button && playing()) melee.block(true); } });
  addEventListener('mouseup', (e) => { if (e.button > 2) { e.preventDefault(); if (`Mouse${e.button}` === blockSettings.button) melee.block(false); } });
  addEventListener('auxclick', (e) => { if (e.button > 2 && playing()) e.preventDefault(); });   // (the side buttons do not go back/forward)
  addEventListener('keydown', (e) => { if (e.code === blockSettings.button && !e.repeat && playing()) melee.block(true); });
  addEventListener('keyup', (e) => { if (e.code === blockSettings.button) melee.block(false); });
  addEventListener('blur', () => melee.block(false));
}
// F31: fijar un enemigo (G o la rueda del mouse); la cámara y el cuerpo lo siguen, los golpes salen hacia él
const lockOn = melee ? createLockOn({ player, camera, canvas: renderer.domElement, targets: foes, hold: () => !!steel.aimed?.gripping && !steel.aimed.item.ref?.shot }) : null;
if (lockOn) melee.lockTarget = () => lockOn.target;
// L31: Escudo de monedas y Campo magnético (por sus ranuras; L71: sin la Ráfaga ni la Lanza)
const steelSkills = slots && melee ? createSteelSkills({ player, camera, coins, allomancy: metals, progress, slots, melee, scene,
  targets: () => people.filter((p) => p.takeHit), now: () => clock.time }) : null;
if (vfx && steelSkills) vfx.steelSkills = steelSkills;   // G12: sus ondas y bruma
// L77: Garra y Arrebatar de hierro
const ironSkills = steelSkills ? createIronSkills({ aim, player, camera, coins, allomancy: metals, slots, registry, scene,
  targets: () => people.filter((p) => p.takeHit), now: () => clock.time }) : null;
// L33: Embestida de peltre (L71: las demás de peltre y las de hierro y cinc se retiraron; vuelven con L77-L79 y L83)
const pewterSkills = steelSkills ? createPewterSkills({ player, allomancy: metals, slots, vitals, melee,
  targets: () => people.filter((p) => p.takeHit), now: () => clock.time }) : null;
// L34: Marca del cazador y Sentidos extremos de estaño
const tinSkills = steelSkills && senses ? createTinSkills({ aim, camera, slots, senses, progress, allomancy: metals, player, scene,
  targets: () => people.filter((p) => p.takeHit), now: () => clock.time }) : null;
// LG4: la mira de la Garra, solo con la Garra en una ranura y lista
// LG4: Arrebatar: el anillo que se vacía hasta que el arma se lanza sola (con sus dos avisos, vfx.js SNATCH_WARN)
if (targetHud && ironSkills && vfx) targetHud.timer = () => { const w = ironSkills.held.find((h) => !h.flying); return w ? { k: w.left / ironSkills.IRON.HOVER_TIME, warn: vfx.snatchWarn(w.left) } : null; };
if (targetHud && ironSkills && slots) targetHud.claw = () => (progress.slotOf('iron_claw') < 0 || slots.cooldown('iron_claw') > 0 ? null : !!ironSkills.clawTarget());
// L36: Calma, Desaliento y Rendición de latón
const brassSkills = steelSkills ? createBrassSkills({ aim, player, camera, slots, vitals, party, allomancy: metals, progress, now: () => clock.time,
  cleanse: () => copperSkills?.cleanse ?? [], targets: () => people.filter((p) => p.applyEmotion) }) : null;
// L37: Desvanecerse y Señuelo de cobre
const copperSkills = steelSkills ? createCopperSkills({ player, slots, allomancy: metals, melee, vitals, party, scene,
  targets: () => people.filter((p) => p.applyEmotion), now: () => clock.time }) : null;
// L83: las habilidades de cinc
const zincSkills = steelSkills ? createZincSkills({ aim, camera, slots, player, melee, vitals, party, progress,
  targets: () => people.filter((p) => p.applyEmotion), now: () => clock.time }) : null;
// L38: el Pulso de bronce
// (Gabi, provisional) el marco del blanco arriba: su vida y sus estados, también los de las habilidades
const targetFrame = player ? createTargetFrame({ aim, extra: (npc) => [
  ...(tinSkills?.marked === npc ? [['tin_mark', 'Marcado', 0, 'Le hacés más daño y lo seguís viendo']] : []),
  ...(zincSkills?.charges(npc) > 0 ? [['zinc_burst', `Carga de cinc ${zincSkills.charges(npc)}/3`, zincSkills.charges(npc), 'El Estallido lo revienta con lo que juntó']] : []),
] }) : null;
const bronzeSkills = steelSkills ? createBronzeSkills({ aim, player, camera, scene, senses, slots, allomancy: metals, progress, party,
  targets: () => people, now: () => clock.time }) : null;
// G14-G19: las ondas y la bruma de los poderes (F34: y las de hierro, cobre, bronce y latón de L77-L82)
if (vfx && steelSkills) vfx.others({ iron: ironSkills, pewter: pewterSkills, tin: tinSkills, zinc: zincSkills, brass: brassSkills, copper: copperSkills, bronze: bronzeSkills, melee, slots, targets: () => people.filter((p) => p.takeHit) });   // (LG4: targets, para el círculo de aturdido)
// L29: el cinc y el latón del jugador enardecen o aplacan a los NPC (emotions.gd)
const emotions = player ? createEmotions({ aim, player, camera, allomancy: metals, targets: () => people.filter((p) => p.applyEmotion) }) : null;
const onDefeat = (npc, [lo, hi], share = 1) => {   // Npc._drop_loot_common: experiencia y unas monedas (L35: o una parte, sin botín)
  progress.addXp(Math.round(npc.xpReward * share));
  for (let i = lo + Math.floor(Math.random() * (hi - lo + 1)); i > 0; i--) {
    const a = Math.random() * Math.PI * 2;
    coins?.scatter(npc.position.clone().setY(npc.position.y + 0.8), new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 1.5), 2.5 + Math.random() * 2, Math.sin(a) * (1 + Math.random() * 1.5)));
  }
};
/** Un soldado (L27) en `at` [x, z]; L53: también lo pone el panel de prueba. */
/** L51: la dificultad de los enemigos que no se piden desde el panel: ?dificultad=facil|medio|dificil (medio si no). */
const levelFlag = DIFFICULTY[flags.get('dificultad')] ? flags.get('dificultad') : 'medio';
function spawnSoldier(at, level = levelFlag, hostile = flags.has('hostiles'), route = null) {
  const s = createGuard({ scene, heightAt: terrain.heightAt, cast: player.ctl.cast, at, registry, onDefeat,
    route, hostile,   // FL4: pelean sin que los provoques (para los encuentros, L52)
    player: { position: () => player.position, down: () => vitals.dead, hit: melee.takeHit, invulnerable: () => !!player.ctl.iframes || !!pewterSkills?.dashing, dodge: () => player.ctl.iframes ?? (pewterSkills?.dashing ? { perfect: false } : null),
      facing: () => player.look.y, crouched: () => !!player.ctl.crouched, speed: () => Math.hypot(player.ctl.velocity.x, player.ctl.velocity.z) } });   // (FL3: hacia dónde mirás, para repartir el anillo de espera)
  soldiers.push(s); people.push(s);   // (se mueven con la gente, y el estaño los ve)
  coins?.bodies.push(s);
  s.onRemove = forget;
  return setDifficulty(s, level);
}
if (player && vitals && flags.has('soldados')) {
  const n = Number(flags.get('soldados') || 3), p0 = player.ctl.position;
  for (let i = 0; i < n; i++) spawnSoldier([p0.x + (i % 3 - 1) * 5, p0.z - 14 - Math.floor(i / 3) * 5 - (i % 2) * 2]);
  if (flags.has('herido') && soldiers[0]) soldiers[0].health = soldiers[0].maxHealth * 0.2;   // (la Rendición pide < 30 %)
}
// L30: alománticos enemigos (allomancer_npc.gd) a unos 20 m adelante: ?alomanticos=violento,lanzamonedas (o =todos). Solo
// si se piden (shortcut: sin el spawner de Godot que los repartía por el mundo; cuando haya zonas de combate, portarlo).
const allomancers = [];
// lo que te hacen el cinc y el latón de un Encendedor o un Aplacador (player.gd apply_emotion): 2 s que se renuevan
const feel = { rioted: -1, soothed: -1 };
copperSkills?.cleanse.push(() => { feel.rioted = feel.soothed = -1; });   // L81: el Paso de humo
let foe = null;
/** Un alomántico enemigo (L30) de tipo `kind` en `at` [x, z]; L53: también lo pone el panel de prueba. */
function spawnAllomancer(kind, at, level = levelFlag) {
  if (!foe) {   // (lo que el alomántico sabe de vos, y vos como blanco de sus monedas: una vez, con el primero)
    foe = {
      position: () => player.ctl.position, velocity: player.ctl.velocity, chest: (out) => coins.chest(out), down: () => vitals.dead, facing: () => player.look.y,
      hit: melee.takeHit, burning: () => metals.burningMetals(), carriesMetal: () => coins.held > 0,
      push: (accel) => player.ctl.allomantic(accel),
      emotion(metal, strength, from) {
        if (vitals.dead) return false;
        if (zincSkills?.rallied) return false;   // L83: la Arenga los hace inmunes
        if (copperSkills?.mirror) { copperSkills.reflect(metal, from); return false; }   // L81: el Espejo mental las devuelve
        if (metals.isBurning('copper')) return false;
        feel[metal === 'zinc' ? 'rioted' : 'soothed'] = clock.time + 2;
        return true;
      },
    };
    coins.bodies.push({ isPlayer: true, position: player.ctl.position, height: 1.8, radius: 0.4, get down() { return vitals.dead; },
      takeHit: (impulse, damage, attacker) => melee.takeHit(impulse, damage, attacker, true) });   // (una moneda: ni guardia ni escudo)
    melee.rioted = () => clock.time < feel.rioted;
  }
  const a = createAllomancer({ kind, scene, heightAt: terrain.heightAt, cast: player.ctl.cast, at, registry, coins, weather, foe, onDefeat });
  allomancers.push(a); people.push(a); coins.bodies.push(a);
  a.onRemove = forget;
  return setDifficulty(a, level);
}
if (player && vitals && coins && flags.has('alomanticos')) {
  const asked = flags.get('alomanticos') || 'todos', p0 = player.ctl.position;
  const kinds = asked === 'todos' ? Object.keys(KINDS) : asked.split(',').filter((k) => KINDS[k]);
  kinds.forEach((kind, i) => spawnAllomancer(kind, [p0.x + (i - (kinds.length - 1) / 2) * 4, p0.z - 20 - (i % 2) * 3]));
}
// L51: koloss (enemigo pesado): ?koloss=N los pone a ~16 m adelante; el panel º también los crea
const kolosses = [];
function spawnKoloss(at, size = undefined, level = levelFlag) {
  const k = createKoloss({ size, scene, heightAt: terrain.heightAt, cast: player.ctl.cast, at, registry, onDefeat,
    player: { position: () => player.position, down: () => vitals.dead, hit: melee.takeHit, invulnerable: () => !!player.ctl.iframes || !!pewterSkills?.dashing, dodge: () => player.ctl.iframes ?? (pewterSkills?.dashing ? { perfect: false } : null),
      facing: () => player.look.y } });
  kolosses.push(k); people.push(k);
  coins?.bodies.push(k);
  k.onRemove = (n) => { for (const c of k.corpse ?? []) c.body.alive = false; if (k.corpse) player.ctl.setSolids(player.ctl.solids.filter((x) => !k.corpse.includes(x))); forget(n); };
  k.onCorpse = (list) => { k.corpse = list; player.ctl.setSolids([...player.ctl.solids, ...list]); };   // (LG2: el cuerpo tirado, sólido)
  return setDifficulty(k, level);
}
if (player && vitals && flags.has('koloss')) {
  const n = Number(flags.get('koloss') || 1), p0 = player.ctl.position;
  const size = flags.get('tamano') ? Number(flags.get('tamano')) : undefined;   // (?tamano=1.5 a 3: el alto en m; sin eso, al azar)
  for (let i = 0; i < n; i++) {
    const k = spawnKoloss([p0.x + (i - (n - 1) / 2) * 7, p0.z - 16 - (i % 2) * 4], size);
    if (flags.has('furia')) k.fury = Number(flags.get('furia') || 100) / 100;   // (?furia=0..100: con cuánta furia arranca, para mirarla)
  }
}
/** L51: saca a un enemigo de todas las listas (cuando desaparece el cuerpo, o al sacarlos a todos). */
function forget(n) {
  for (const list of [soldiers, kolosses, allomancers, people, coins?.bodies ?? []]) { const i = list.indexOf(n); if (i >= 0) list.splice(i, 1); }
}
/** L53: saca a todos los soldados, kolosses y alománticos del mundo. */
function clearEnemies() {
  for (const n of [...soldiers, ...kolosses, ...allomancers]) { n.dispose(); forget(n); }
}
/** L51: un lugar libre cerca tuyo para un enemigo nuevo, desde donde estés (en un callejón, dentro de una casa, en una
 *  ladera): se prueba un anillo de 7 a 12 m, de adelante hacia atrás, y se queda con el primero que está a una altura
 *  parecida a la tuya, sin nada en el medio y lejos de los que ya hay; si ninguno sirve, a 2,5 m de tu lado. */
function spawnSpot() {
  const p = player.ctl.position, yaw = player.look.y, eye = new THREE.Vector3(), dir = new THREE.Vector3();
  const others = [...soldiers, ...kolosses, ...allomancers].filter((e) => !e.down);
  for (const r of [10, 8, 12, 7]) {
    for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const x = p.x - Math.sin(yaw + a) * r, z = p.z - Math.cos(yaw + a) * r, y = terrain.heightAt(x, z);
      if (Math.abs(y - p.y) > 2.5) continue;
      eye.set(p.x, p.y + 1.2, p.z); dir.set(x - p.x, y + 1.2 - eye.y, z - p.z);
      const far = dir.length();
      if (player.ctl.cast(eye, dir.normalize(), far, false)) continue;
      if (others.some((e) => Math.hypot(e.position.x - x, e.position.z - z) < 3)) continue;
      return [x, z];
    }
  }
  return [p.x - Math.sin(yaw + 1.57) * 2.5, p.z - Math.cos(yaw + 1.57) * 2.5];
}
/** Monigote de entrenamiento (como los del LoL): un soldado quieto que no pelea y no muere. Con la vida en 0 (queda en 1) y 3 s sin
 *  golpes, se cura rápido hasta 100 %. Guarda el último golpe y el mayor. */
function spawnDummy(at) {
  const s = spawnSoldier(at, 'medio', false);
  s.training = true; s.dummyName = 'Monigote de práctica';
  s.maxHealth = s.health = 1000; s.lastHit = 0; s.bestHit = 0;
  let emptied = false, lastAt = -99;
  const hit = s.takeHit, update = s.update;
  s.takeHit = (impulse, damage, attacker, ...rest) => {
    lastAt = clock.time; s.lastHit = Math.round(damage * 10) / 10; s.bestHit = Math.max(s.bestHit, s.lastHit);
    const r = hit(impulse, Math.min(damage, Math.max(s.health - 1, 0)), null, ...rest);   // (sin atacante: no se enoja; nunca llega a morir)
    if (s.health <= 1.0001) emptied = true;
    return r;
  };
  s.update = (dt) => {
    update(dt);
    s.markCombat();   // (la barra de vida siempre a la vista)
    if (emptied && clock.time - lastAt > 3) {   // sin golpes por 3 s: se cura rápido
      s.health = Math.min(s.maxHealth, s.health + s.maxHealth * 1.5 * dt);
      if (s.health >= s.maxHealth) emptied = false;
    }
  };
  return s;
}
/** L53: para el panel de prueba: un enemigo cerca tuyo (soldado, koloss o un tipo de alomántico). */
const enemies = player && vitals && coins && melee ? {
  kinds: [['monigote', 'Monigote', 'De práctica: quieto, no muere ni te pega'], ['soldado', 'Soldado', 'Rodea en grupo y da la alarma'], ['koloss', 'Koloss', 'Bestia: va recto a pegarte'],
    ...Object.entries(KINDS).map(([k, v]) => [k, v.name, {
      violento: 'Bruto de peltre', lanzamonedas: 'Tirador móvil de acero', atraedor: 'Desvía monedas y se lanza', ojo: 'Vigía: da la alarma',
      humeador: 'Cubre a los suyos con humo', buscador: 'Te siente con bronce y avisa', nacido: 'El más completo',
      aplacador: 'Te aplaca', encendedor: 'Te enardece' }[k] ?? ''])],
  levels: Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name]),
  /** Uno nuevo cerca tuyo de ese tipo y dificultad ('facil', 'medio' o 'dificil'). */
  spawn(kind, level = 'medio') {
    const at = spawnSpot();
    if (kind === 'monigote') return spawnDummy(at);
    return kind === 'soldado' ? spawnSoldier(at, level) : kind === 'koloss' ? spawnKoloss(at, undefined, level) : spawnAllomancer(kind, at, level);
  },
  /** Los que hay: tipo, dificultad y vida (para el panel). */
  list: () => [...soldiers, ...kolosses, ...allomancers].map((e) => e.training ? ({ name: e.dummyName, level: 'medio', health: Math.round(e.health), max: e.maxHealth, down: false, text: `${Math.round(e.health)}/${e.maxHealth} · último ${e.lastHit} · mayor ${e.bestHit}` }) : ({ name: e.item?.label ?? e.kind, level: e.level, health: Math.round(e.health), max: e.maxHealth, down: e.down })),
  /** L70: el enemigo vivo más cerca tuyo (para probar el reconocido), o null. */
  nearest() {
    let best = null, d = Infinity;
    for (const e of [...soldiers, ...kolosses, ...allomancers]) {
      const k = e.down ? Infinity : e.position.distanceTo(player.ctl.position);
      if (k < d) { d = k; best = e; }
    }
    return best;
  },
  clear: clearEnemies,
  get count() { return soldiers.length + kolosses.length + allomancers.length; },
} : null;
// L52: el encuentro de referencia (?encuentro): oleadas en la arena; Y lo reinicia
const encounter = encounterOn && player && vitals && coins && melee ? createEncounter({
  level: levelFlag,
  spawn: (kind, at, level) => (kind === 'soldado' ? spawnSoldier(at, level, true) : kind === 'koloss' ? spawnKoloss(at, undefined, level) : spawnAllomancer(kind, at, level)),
  clear: clearEnemies, vitals,
  player: {
    position: () => player.ctl.position,
    reset() {   // te deja lleno (vida, resistencia, metales y monedas) en la entrada
      vitals.dead = false; vitals.health = vitals.maxHealth; vitals.stamina = vitals.max; vitals.exhausted = false;
      const [x, z] = ARENA.start;
      player.ctl.position.set(x, terrain.heightAt(x, z), z); player.ctl.velocity.set(0, 0, 0); player.drive = null; player.revive?.();
      metals.stopAll(); for (const id of METAL_IDS) metals.reserve[id] = metals.maxReserve(id);
      coins.held = Math.max(coins.held, 100);
    },
  },
}) : null;
// F35: un nivel: una estación por poder, con sus enemigos y objetivos (levels/level.js)
const stage = levelDef && vitals && coins && melee ? createLevel(levelDef, {
  power: flags.get('poder') === 'max' ? 'max' : 'min', place: room, player, progress, slots, metals, coins, vitals, melee, steel, party, lockOn, senses, physics,
  steelSkills, ironSkills, pewterSkills, copperSkills, zincSkills, powers: [steelSkills, ironSkills, pewterSkills, tinSkills, zincSkills, brassSkills, copperSkills, bronzeSkills],
  spawn: ({ kind, at, hostile = false, route, size }, level) => (kind === 'soldado' ? spawnSoldier(at, level, hostile, route) : kind === 'koloss' ? spawnKoloss(at, size, level) : spawnAllomancer(kind, at, level)),
  clear() { clearEnemies(); feel.rioted = feel.soothed = -1; metals.flareBlocked = metals.rioted = false; }, card: createLevelCard({ progress }),
}) : null;
// L29: un estado a un soldado (para probar). ?estado=domado se lo pone al primero (el de la izquierda) por 10 minutos
function putState(npc, estado, segundos = 30) {
  const put = { enardecido: () => npc.riot(segundos), aplacado: () => npc.soothe(segundos), desalentado: () => npc.dishearten(segundos),
    huyendo: () => npc.panic(segundos, player.ctl.position), domado: () => npc.tame(segundos, { position: player.ctl.position }),
    perdido: () => { npc.riot(segundos); npc.loseTrack(segundos); },   // (enardecido: sin perderte, te vendría a pegar)
    desarmado: () => npc.disarm(segundos), rendido: () => npc.surrender(),
    // (LF6, LF7: todavía sin lógica: quieto y con la pose)
    dormido: () => npc.stun(segundos, null, 'asleep'), controlado: () => npc.stun(segundos, null, 'controlled'), guardiaRota: () => npc.stun(Math.min(segundos, 2), null, 'guardBroken') }[estado];
  return put ? (put(), npc.state) : 'estados: enardecido, aplacado, desalentado, huyendo, domado, perdido, desarmado, rendido, dormido, controlado, guardiaRota';
}
if (flags.get('estado') && soldiers[0]) putState(soldiers[0], flags.get('estado'), 600);
if (vitals) {
  vitals.fixed = sandbox && !encounterOn && !stage;   // (en el encuentro (L52) sí te podés morir)
  // (en las salas y los chequeos, fijas: nadie se cansa ni se muere probando; Esc las cambia)
  const ctl = player.ctl, home = ctl.position.clone();
  ctl.spend = vitals.spend;
  ctl.landed = vitals.impact;
  vitals.on((e) => {
    if (e.type === 'hurt') player.hurt(e.amount);
    else if (e.type === 'died') { player.drive = { x: 0, y: 0 }; player.die(); }
    else if (e.type === 'respawn') { ctl.position.copy(home); ctl.velocity.set(0, 0, 0); player.drive = null; player.revive(); }
  });
}
stage?.go(challengeDef?.station ?? 0);   // (F35; after the death and the respawn of above)
// L92: un desafío (levels/challenge-mode.js): el reloj, ganar o perder y el mejor tiempo; la pantalla es mínima (ui/challenge-hud.js, G23)
const challenge = stage && challengeDef ? createChallengeMode({ level: stage, challenge: challengeDef, player, vitals, records: createRecords(), hud: createChallengeHud() }) : null;
const challengeGhost = challenge ? createChallengeGhost({ scene, mode: challenge, metals }) : null;   // LG12: el fantasma de tu mejor vuelta
// L16: la barra inferior de Godot; L22: con los efectos que te afectan encima
const hurtVignette = vitals ? createDamageVignette({ vitals }) : null;   // G7: el rojo del daño
const portrait = vitals && player ? createPortrait({ player }) : null;   // G8: Vin pintada en el retrato
const abilityBar = vitals ? createAbilityBar({ progress, slots, vitals, portrait, effects: createEffects({ allomancy: metals, senses, vitals, skills: () => [...(pewterSkills?.status() ?? []), ...(zincSkills?.rallyLeft > 0 ? [{ id: 'rally', name: 'Arenga', buff: true, left: zincSkills.rallyLeft, total: zincSkills.ZINC.RALLY_TIME, metal: 'zinc' }] : [])] }) }) : null;
const skillWindow = player ? createSkillWindow({ progress, slots, canvas: renderer.domElement }) : null;   // L17: el árbol (K)
const statsWindow = player ? createStatsWindow({ progress, stats: charStats, slots, canvas: renderer.domElement }) : null;   // L69: stats (J)
// L47: el panel de prueba del personaje (º), solo probando
// LF3: la voz de alarma: el soldado grita; el Ojo y el Buscador tocan el cuerno, con un ojo de alerta encima. Al que la da se lo ve darla
NPC_EVENTS.on('alarm', ({ npc, kind }) => {
  const horn = kind !== 'soldado';
  sfx.play('alarm', npc.position, { horn }); npc.react('shout', 1);
  if (horn) vfx?.alert(npc);
});
const castSounds = player ? createCastSounds({ slots, sfx }) : null;   // LF9: cada habilidad suena según su metal
// LF5-LF8: los gestos a mano (pestaña Gestos), para verlos sin esperar la lógica de cada habilidad
const gestureTest = player && {
  metals: METAL_IDS.map((m) => [METALS[m].label, Object.keys(SKILL_POSES).filter((id) => id.startsWith(`${m}_`))
    .map((id) => [id, `${findSkill(id.replace(/_end$/, '')).name}${id.endsWith('_end') ? ' (al terminar)' : ''}`])]).filter(([, l]) => l.length),
  play(id, front) {
    const to = new THREE.Vector3(Math.sin(player.look.y), 0, Math.cos(player.look.y)).multiplyScalar(front ? 1 : -1);
    if (SKILL_POSES[id].charges) player.ctl.charge(to, 19, id === 'pewter_charge' ? 0.4 : 0.25);   // (el envión es de la lógica)
    castSounds.demo(id, SKILL_POSES[id].lands ?? SKILL_POSES[id].hit * SKILL_POSES[id].dur);
    player.skill(id, player.position.clone().addScaledVector(to, 5).setY(player.position.y + 1.3));
  },
  poses: [['guardiaRota', 'Guardia rota'], ['controlado', 'Controlado'], ['dormido', 'Dormido']],
  pose: (estado) => { const npc = enemies?.nearest(); if (npc) putState(npc, estado, 6); },
};
const testPanel = player && vitals ? createTestPanel(   // (º, también en el juego normal: Lucho, 2026-12-09)
  { vitals, coins, metals, progress, slots, enemies, party, gestures: gestureTest }) : null;
// L20: frascos (T bebe uno) y el inventario (I), por ahora solo con frascos y oro
const vials = vitals ? createVials({ allomancy: metals, vitals }) : null;
const inventory = vials ? createInventoryWindow({ vials, coins, slots, skin: player?.skin, canvas: renderer.domElement }) : null;
const hudCorner = vials ? createHudCorner({ vials, coins }) : null;   // L21: frascos, oro y arma, a la derecha
// L59: la partida (dónde estás, vida, metales, monedas, frascos, mochila, capa), solo donde se guarda la progresión
const save = vials && !sandbox ? createSave({ player, vitals, metals, coins, vials, inventory, progress }) : null;
save?.load({ place: !flags.has('en') });   // (con ?en, arrancás ahí con lo demás de la partida)
// L58: viajar con el mapa grande (M): al punto más alto de ahí (un techo o el piso), parada y quieta
const down = new THREE.Vector3(0, -1, 0);
function travel(x, z) {
  const hit = player.ctl.cast(new THREE.Vector3(x, 400, z), down, 500, false);
  player.ctl.position.set(x, Math.max(hit?.point.y ?? -Infinity, terrain.heightAt(x, z)) + 0.05, z);
  player.ctl.velocity.set(0, 0, 0);
}
const cityMap = player ? createCityMap({ renderer, scene, city, player,   // L23: minimapa y brújula
  marks: createMapMarks({ player, camera, foes: () => [...soldiers, ...kolosses, ...allomancers], senses, tinSkills, copperSkills, metals, lockOn }),   // LG15
  places: ZONES.filter((zone) => tests || !zone[5]), travel: sala ? null : travel,
  onToggle: (open) => { if (slots) { slots.blocked = open; if (open) slots.releaseAll(); } } }) : null;
if (vials) {
  vials.onChange = inventory.refresh;
  vials.on((e) => {
    if (e.type === 'start') player?.gesture('drink', player.position, 'drink');   // F9
    else if (e.type === 'cancel') player?.dropGesture('drink');   // FL1: el frasco vuelve al cinturón
  });
  addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !slots?.blocked && !player?.down && !document.querySelector('.wp.open')) vials.drink(); });
}
const net = player && flags.has('red') ? createNet({ scene, player }) : null;   // L10: experimento de red
if (terrain && !sala) {
  floor.visible = false;
  createWater(scene);
}
if (freecam) {
  // ?cam=x,z,alto,mirax,miraz: otro punto de vista (para las capturas), a `alto` m del suelo
  const [cx, cz, up, lx, lz] = flags.get('cam').split(',').map(Number);
  camera.position.set(cx, terrain.heightAt(cx, cz) + up, cz);
  camera.lookAt(lx, terrain.heightAt(lx, lz), lz);
}
const lag = Number(flags.get('lag')) || 0;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = createClock();
// F32: every blow on an NPC flashes, sounds, chips, kicks and freezes the game; the dead pop
const hitPunch = player ? createHitPunch({ scene, clock, player, events: NPC_EVENTS, sfx, hud: targetHud }) : null;

// F12: los poderes que suenan (como vfx.update: un agarre nuevo y los eventos nuevos de las monedas)
sfx.attach();
if (flags.has('sonidos')) createAudition();   // F12: un botón por sonido, para escucharlos sueltos
const heard = { push: null, pull: null, rope: null }, thrownAt = new WeakMap();   // F12: the grip last heard and when each coin left her hand
const steps = player ? createFootsteps({ player, people: () => people, play: (...a) => sfx.play(...a), ear: camera, surface: (p) => (terrain.paved?.(p.x, p.z) || p.y > terrain.heightAt(p.x, p.z) + 0.2 ? 'stone' : 'dirt') }) : null;   // F34
function hearPowers() {
  steps?.update();
  let i = coins.events.length;
  while (i > 0 && !coins.events[i - 1].snd) i--;
  const volley = coins.events.slice(i).filter((e) => e.type === 'launch').length > 2;   // (el escudo que revienta: cada una más liviana)
  for (; i < coins.events.length; i++) {
    const e = coins.events[i];
    e.snd = true;
    const pos = e.coin.pos, speed = e.speed ?? 0;
    if (e.type === 'throw' || e.type === 'launch') {   // (las tuyas salen de tu mano: en 2D)
      if (!e.coin.pellet) sfx.play('coin_fire', e.coin.owner ? pos : null, { light: volley });   // (LF5: el Escopetazo suena entero, cast-sounds.js)
      thrownAt.set(e.coin.item, clock.time);
    } else if (e.type === 'wall' || e.type === 'land') {
      // shortcut: "metal" = un ancla fija o una pieza a menos de 1,2 m (no hay material en el choque); si hace falta, que el rayo lo diga
      const metal = registry.near(pos, 1.2).some((m) => m.kind === 'fixed' || m.kind === 'body');
      sfx.play(metal ? 'coin_metal' : 'coin_stone', pos, { speed, land: e.type === 'land' });
    } else if (e.type === 'hitBody') sfx.play('coin_hit', pos, { speed, pellet: e.coin.pellet });
  }
  // F12: el puño suena al pegar (el evento 'hit' sale en el impacto, no al tirar el golpe) y el aire al tirarlo
  const fist = melee?.events ?? [];
  for (i = fist.length; i > 0 && !fist[i - 1].snd; i--);
  for (; i < fist.length; i++) {
    const e = fist[i];
    e.snd = true;
    if (e.type === 'hit') sfx.play('punch', e.npc.position, { crit: e.crit, finisher: e.finisher, guarded: e.guarded });
    else if (e.type === 'swing') sfx.play('swing');
    else if (e.type === 'blocked' || e.type === 'parry') hitPunch?.clash(e);   // F32: your guard clashes (sparks, clang, freeze)
    else if (e.type === 'deflected') sfx.play('coin_metal', null, { speed: 20 });   // F34: the coins of the shield stop it
    else if (e.type === 'hurt') {   // F34: you feel what you take, and a broken guard over everything else
      if (e.broke) { hitPunch?.clash(e); sfx.play('land', null, { speed: 12 }); }
      else sfx.play('blow', null, { weight: Math.min(e.damage / 30, 1) });
    }
  }
  // F12: el balanceo (steel-iron.js engancha con ctl.tether, no con el agarre de tirar: por eso no sonaba). Cada enganche
  // es una liana nueva (otro punto): suena el enganche; al soltar, el "fwip"; mientras cuelga, el viento según la velocidad.
  const rope = player?.ctl.swinging ?? null;
  if (rope !== heard.rope) { sfx.play(rope ? 'latch' : 'release'); heard.rope = rope; }
  sfx.wind(rope ? player.ctl.velocity.length() : 0);
  for (const name of ['push', 'pull']) {
    const t = steel.grips[name].target;
    // (the coin she throws is pushed by steel at once: its own sound is enough)
    const justThrown = t && clock.time - (thrownAt.get(t) ?? -Infinity) < 0.3;
    if (t && t !== heard[name] && !justThrown) sfx.play(name === 'push' ? 'steel_push' : 'iron_pull');
    heard[name] = t;
  }
  sfx.update(camera);
}

/** Un cuadro: el mundo avanza `clock.dt` y se dibuja. */
function frame(real) {
  const t0 = performance.now();
  clock.tick(real);
  renderer.info.reset();
  while (performance.now() - t0 < lag) { /* ?lag: una máquina lenta */ }
  if (player) {
    slots.update();
    vitals.update(clock.dt, player.ctl);
    if (vials?.drinking > 0 && (player.ctl.roll != null || player.down)) vials.cancel();   // FL1: rodar corta el trago (_start_roll)
    vials?.update(clock.dt);
    if (vials) player?.skin.belt?.set(vials.kind, vials.charges);   // G6
    player.ctl.tired = vitals.speed;
    steel.update(clock.dt);   // (antes que el jugador: su aceleración entra en este cuadro)
    for (const p of people) p.update(clock.dt);
    encounter?.update(clock.dt);   // L52
    stage?.update(clock.dt);       // F35
    challenge?.update(clock.dt);   // L92
    challengeGhost?.update(clock.dt, player.ctl.position);   // LG12
    if (nav && NPCS.size) nav.update(player.ctl.position);   // FL2
    kredik?.update(clock.dt, player.ctl.position);   // L64
    life?.update(clock.dt, clock.time, camera);      // L67
    terris?.update(camera);                          // L68
    senses.update(clock.dt, clock.paused ? 0 : clock.real);
    melee?.update(clock.dt);
    steelSkills?.update(clock.dt);
    ironSkills?.update(clock.dt);
    pewterSkills?.update(clock.dt);
    tinSkills?.update(clock.dt);
    copperSkills?.update(clock.dt);
    zincSkills?.update(clock.dt);
    brassSkills?.update(clock.dt);
    bronzeSkills?.update();
    emotions?.update();
    if (allomancers.length) {   // L30: el latón de un Aplacador no te deja avivar; el cinc de un Encendedor, enardecido
      const soothed = clock.time < feel.soothed;
      if (metals.flareBlocked !== soothed) metals.flareBlocked = soothed;
      metals.rioted = clock.time < feel.rioted;
    }
    lockOn?.update(clock.dt);
    player.update(clock.dt, clock.paused ? 0 : clock.real);
    metals.update(clock.paused ? 0 : clock.real);   // (tiempo real: si el mundo va más lento, las reservas no duran más)
    metalList.update(clock.real);
    hurtVignette?.update(clock.real); abilityBar.update(clock.real); hudCorner?.update(); cityMap?.update(); testPanel?.update();
    net?.update();
    coins.update(clock.dt);
    vfx.update(clock.dt);
    speedMist?.update(clock.dt);
    hitPunch?.update();
    hearPowers();
    targetHud.update();
    targetFrame?.update(clock.dt);
    room?.update(clock.dt, { player, metals, coins, registry });
    terrain.follow(camera.position);
  } else if (freecam) {
    freecam.update(clock.dt);
    terrain.follow(camera.position);
  } else if (demo?.view) {
    demo.view(camera);
  }
  city?.update(camera.position);
  weather.update(clock.time, camera, renderer.domElement.height);
  sky.bake(renderer, clock.time, clock.frame);
  if (demo) { demo.update(clock.dt); demo.draw(); }
  if (pieces) { pieces.update(clock.dt); pieces.draw(); portico?.draw(); breakHouse?.update(clock.dt); }
  else if (breach) physics.update(clock.dt);   // (con las piezas de prueba, ellas avanzan el mundo)
  breach?.draw();
  room?.draw();   // (después de steel.update: sus impulsos entran en este paso)
  if (clock.frame % quality.set.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  post.render(scene, camera);
  stats(clock.real, performance.now() - t0);
  if (real == null) quality.sample(clock.real * 1000);
}

// (F33: the shaders of the world compile in parallel before the first frame, instead of one by one inside it)
await post.compile(scene, camera);

// ?capture: nadie mueve el reloj salvo window.lab.step, así una captura sale igual siempre. Con física espera cada
// lectura de la GPU antes del cuadro siguiente, para que lo dibujado sea el paso de ese cuadro.
window.lab = {
  async step(dt = 1 / 60, n = 1) {
    for (let i = 0; i < n; i++) { frame(dt); if (physics) await physics.read(); }
    if (demo) { demo.draw(); renderer.info.reset(); post.render(scene, camera); }
  },
};
if (!lab) renderer.setAnimationLoop(() => frame());
if (player) guardBrowserKeys(renderer.domElement);   // F8: las teclas son del juego
if (player && !lab) {
  createWorldPanel({ weather, quality, hud: targetHud, sala, progress, vitals, save, canvas: renderer.domElement });   // L57: el menú de Escape
  if (tests || flags.has('debug')) createTasksPanel({ metals });   // (L56: el panel P de pruebas, solo probando)
}
if (flags.has('debug')) window.game = { stage, challenge, challengeGhost, levels: LEVELS, aim, brassSkills, zincSkills, copperSkills, tinSkills, ironSkills, npcEvents: NPC_EVENTS, announceIncoming, party, hitPunch, charStats, statsWindow, lockOn, kredik, landmarks, manor, region, life, terris, nav, NAV, encounter, crowd: player ? crowdFor(player.ctl.position) : null, testPanel, enemies, soldiers, kolosses, spawnKoloss, randomSize, npcEvents: NPC_EVENTS, allomancers, brassSkills, copperSkills, bronzeSkills, melee, steelSkills, pewterSkills, tinSkills, emotions, renderer, scene, camera, clock, quality, physics, demo, terrain, city, houses, portico, breakHouse, progress, save, slots, vitals, hurtVignette, abilityBar, skillWindow, vials, inventory, hudCorner, cityMap, targetHud, breach, weather, player, metals, metalList, registry, coins, steel, vfx, pieces, senses, people, room, paint, post, net, sfx };
// L29: para probar a mano los estados de los NPC desde la consola: game.poner('domado') (al soldado más cerca), 30 s
if (flags.has('debug')) window.game.poner = (estado, segundos = 30) => {
  const near = soldiers.filter((s) => !s.down).sort((a, b) => a.position.distanceTo(player.ctl.position) - b.position.distanceTo(player.ctl.position))[0];
  return near ? putState(near, estado, segundos) : 'no hay soldados';
};

// L8: lo que el contador (Ctrl+F3) muestra del jugador y de las fuerzas. Solo lee el estado.
function devInfo() {
  if (!player) return '';
  const c = player.ctl, v = c.velocity, p = player.position;
  const state = c.swimming ? 'nadando' : c.ledge ? 'colgado' : c.traverse ? (c.traverse.kind === 'vault' ? 'saltando obstáculo' : 'trepando') : c.roll != null ? 'rodando'
    : c.swinging ? 'balanceo' : c.onFloor ? (c.crouched ? 'agachado' : 'suelo') : 'aire';
  let text = `${state}  ${Math.hypot(v.x, v.z).toFixed(1)} m/s  vy ${v.y.toFixed(1)}  alto ${(p.y - c.groundAt(p.x, p.z)).toFixed(1)} m`;
  const burning = metals ? Object.keys(metals.state).filter((m) => metals.isBurning(m)) : [];
  if (burning.length) text += `\nquemando ${burning.map((m) => `${METALS[m].label}${metals.isFlaring(m) ? ' (avivando)' : ''}`).join(', ')}`;
  if (steel) {
    for (const g of Object.values(steel.grips)) {
      if (g.target) text += `\n${g.name === 'push' ? 'empuja' : 'tira'} ${g.target.label} a ${g.target.position.distanceTo(p).toFixed(1)} m`;
    }
    if (steel.accel > 0) text += `\nfuerza ${steel.accel.toFixed(1)} m/s²`;
  }
  if (net) text += `\nred: ${net.peers.size + 1} jugadores, ping ${net.rtt == null ? '…' : `${net.rtt.toFixed(0)} ms`}`;
  return text;
}
