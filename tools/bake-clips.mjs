// Hornea los clips reales del proyecto Godot (Meshy, mismo esqueleto que los héroes) a posiciones de las articulaciones
// del monigote: src/character/clips.json. Cada cuadro: [adelante, arriba, derecha] de cada articulación de JOINTS,
// en fracciones del alto del modelo, respecto del punto del piso bajo el cuerpo (el juego mueve la cápsula).
// Uso: node tools/bake-clips.mjs <carpeta assets/meshy del worktree godot, ej. ../mistborn-godot/assets/meshy>   (--look <clip> imprime la cadera cuadro a cuadro)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';

const JOINTS = { pelvis: 'Hips', chest: 'Spine', neck: 'neck', head: 'Head', hipL: 'LeftUpLeg', hipR: 'RightUpLeg', kneeL: 'LeftLeg',
  kneeR: 'RightLeg', ankleL: 'LeftFoot', ankleR: 'RightFoot', toeL: 'LeftToeBase', toeR: 'RightToeBase', shoulderL: 'LeftArm',
  shoulderR: 'RightArm', elbowL: 'LeftForeArm', elbowR: 'RightForeArm', handL: 'LeftHand', handR: 'RightHand' };
const NAMES = Object.keys(JOINTS), FPS = 30, TOE = 0.018;
// kind: 'loop' andar (fase 0 = el pie izquierdo bien adelante) · 'idle' quieto ·
// 'air' una vez, con la cadera fija a `hips` (el alto lo da la cápsula) · 'down' una vez en el piso, con su alto real y la
// cadera sobre la cápsula. [desde, hasta]: el tramo, de 0 a 1.
const CLIPS = {
  idle: { file: 'Vin', clip: 'Idle_11', kind: 'idle' },
  walk: { file: 'MistbornHood', clip: 'Walking', kind: 'loop' },
  run: { file: 'MistbornHood', clip: 'Running', kind: 'loop', sink: 0.028 },   // (el pie de apoyo quedaba a 4 cm)
  sprint: { file: 'MistbornHood', clip: 'RunFast', kind: 'loop', stride: 2.06 },   // (casi no apoya: la de Godot, 7 m/s)
  jump: { file: 'MistbornHood', clip: 'Regular_Jump', kind: 'air', range: [0.25, 0.56], hips: 0.53 },
  vault: { file: 'Vin', clip: 'Parkour_Vault_1', kind: 'air', range: [0.15, 0.82], hips: 0.5 },
  vault2: { file: 'Vin', clip: 'Parkour_Vault_2', kind: 'air', range: [0.18, 0.8], hips: 0.5 },
  vault3: { file: 'Vin', clip: 'Parkour_Vault_3', kind: 'air', range: [0.12, 0.62], hips: 0.62 },   // (la pirueta: solo esprintando)
  // volando: saliendo disparado, de costado a toda velocidad, estirado a más todavía, cayendo de muy alto y planeando
  rise: { file: 'VinCorregida', clip: 'Vuelo_A', kind: 'air', range: [0.28, 0.45], hips: 0.55 },
  fly: { file: 'VinCorregida', clip: 'Vuelo_B', kind: 'air', hips: 0.55 },
  soar: { file: 'VinCorregida', clip: 'Vuelo_Moneda', kind: 'air', range: [0.75, 1], hips: 0.55 },
  freefall: { file: 'Vin', clip: 'Fall1', kind: 'air', range: [0, 0.5], hips: 0.55 },
  glide: { file: 'Vin', clip: 'Fall2', kind: 'air', hips: 0.55 },
  // colgado de la cuerda: de piernas atrás (bajando) a piernas lanzadas adelante (subiendo)
  swing: { file: 'Vin', clip: 'Grab_Bar_and_Swing_Forward', kind: 'air', range: [0.3, 0.58], hips: 0.55 },
  // golpes contra el piso o una pared
  land: { file: 'Vin', clip: 'Charged_Ground_Slam', kind: 'down', range: [0.57, 0.98] },
  prone: { file: 'Vin', clip: 'push_up_to_idle', kind: 'down', range: [0.08, 0.9] },   // (de boca: el ragdoll cae y de ahí se levanta)
  arise: { file: 'Vin', clip: 'Arise', kind: 'down', range: [0, 0.88] },
  hit: { file: 'Vin', clip: 'Hit_Reaction_to_Waist', kind: 'down', range: [0.12, 0.75] },
  // variantes de poderes (se turnan): tiro por arriba, de revés y desde abajo; empujes y tirones a dos manos o a una
  throw2: { file: '../mixamo/HeroMixamoXBot', clip: 'frisbee_throw_mx', kind: 'air', range: [0.27, 0.5], hips: 0.5 },
  throw3: { file: 'Vin', clip: 'Female_Crouch_Pick_Throw_Forward', kind: 'air', range: [0.37, 0.58], hips: 0.5 },
  push2: { file: 'Vin', clip: 'mage_soell_cast_7', kind: 'air', range: [0.15, 0.5], hips: 0.5 },
  push3: { file: 'Vin', clip: 'mage_soell_cast_3', kind: 'air', range: [0.12, 0.45], hips: 0.5 },
  pull2: { file: 'Vin', clip: 'mage_soell_cast_7', kind: 'air', range: [0.12, 0.48], hips: 0.5 },
  pull3: { file: 'Vin', clip: 'Punch_Forward_with_Both_Fists', kind: 'air', range: [0.18, 0.55], hips: 0.5 },
  // al encender un metal
  shout: { file: 'Vin', clip: 'Sword_Shout', kind: 'air', range: [0.1, 0.55], hips: 0.5 },
  flex: { file: '../mixamo/HeroMixamoXBot', clip: 'taunt_flex_mx', kind: 'air', range: [0.2, 0.75], hips: 0.5 },
  focus: { file: 'Vin', clip: 'mage_soell_cast_1', kind: 'air', range: [0.2, 0.65], hips: 0.5 },
  reach: { file: 'Vin', clip: 'mage_soell_cast_8', kind: 'air', hips: 0.5 },
  // parkour: voltereta del rebote, frenada afirmándose, resbalón, y colgado del borde (quieto y desplazándose)
  flip: { file: 'Vin', clip: 'Wall_Flip', kind: 'air', range: [0.25, 0.82], hips: 0.55 },
  stop: { file: 'Vin', clip: 'Sprint_and_Sudden_Stop', kind: 'down', range: [0.2, 0.52] },
  slip: { file: 'Vin', clip: 'Fall_from_Bar', kind: 'air', range: [0, 0.6], hips: 0.55 },
  ledge: { file: 'Vin', clip: 'Bar_Hang_Idle', kind: 'air', hips: 0.53, fps: 12 },
  shimmyL: { file: 'Vin', clip: 'Hang_and_Climb_Left', kind: 'air', hips: 0.53 },
  shimmyR: { file: 'Vin', clip: 'Hang_and_Climb_Rght', kind: 'air', hips: 0.53 },
  // esperando (quieto mucho rato) y recuperando el aire después de esprintar; con peltre, el esprint es otro
  wait1: { file: 'Vin', clip: 'Idle_13', kind: 'idle', fps: 12 },
  wait2: { file: 'Vin', clip: 'Long_Breathe_and_Look_Around', kind: 'idle', fps: 12 },
  wait3: { file: 'Vin', clip: 'Idle_14', kind: 'idle', fps: 12 },
  breath: { file: 'Vin', clip: 'Catching_Breath', kind: 'idle', range: [0.62, 1], fps: 12 },
  psprint: { file: 'Vin', clip: 'Lean_Forward_Sprint', kind: 'loop', stride: 2.3 },
  // poderes (solo la mitad de arriba)
  throw: { file: '../actionforge/AFClips', clip: 'overhandthrow_adjusted', kind: 'air', range: [0.1, 0.46], hips: 0.5 },
  push: { file: 'Vin', clip: 'Punch_Forward_with_Both_Fists', kind: 'air', range: [0.3, 0.6], hips: 0.5 },
  pull: { file: 'Vin', clip: 'mage_soell_cast_3', kind: 'air', range: [0.05, 0.45], hips: 0.5 },
};

function load(path) {
  const b = readFileSync(path), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const SIZE = { SCALAR: 1, VEC3: 3, VEC4: 4 };
  const read = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], size = SIZE[a.type];
    if (a.componentType !== 5126) throw new Error(`accessor no float: ${a.componentType}`);
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? size * 4;
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: size }, (_, c) => bin.readFloatLE(start + k * stride + c * 4)));
  };
  const parent = [];
  json.nodes.forEach((node, i) => (node.children ?? []).forEach((c) => { parent[c] = i; }));
  const index = new Map(json.nodes.map((node, i) => [node.name.toLowerCase(), i]));
  return { json, read, parent, index };
}

/** Las posiciones del mundo de los huesos de JOINTS (y la coronilla) en el instante `t` de `anim` (null: en reposo). */
function sampler(model, anim) {
  const { json, read, parent, index } = model;
  const channels = (anim?.channels ?? []).map((c) => {
    const s = anim.samplers[c.sampler];
    return { node: c.target.node, path: c.target.path, step: s.interpolation === 'STEP', times: read(s.input).map((x) => x[0]), values: read(s.output) };
  });
  const find = (name) => {
    const i = index.get(name.toLowerCase());
    if (i == null) throw new Error(`falta el hueso ${name}`);
    return i;
  };
  const ids = NAMES.map((n) => find(JOINTS[n])), crown = find('HeadTop_End');
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  return (t) => {
    const local = json.nodes.map((n) => ({ translation: n.translation ?? [0, 0, 0], rotation: n.rotation ?? [0, 0, 0, 1], scale: n.scale ?? [1, 1, 1] }));
    for (const c of channels) {
      if (!(c.path in local[c.node])) continue;
      let k = c.times.findIndex((x) => x > t);
      k = k < 0 ? c.times.length - 1 : Math.max(k - 1, 0);
      const j = Math.min(k + 1, c.times.length - 1), span = c.times[j] - c.times[k];
      const u = c.step || span <= 0 ? 0 : THREE.MathUtils.clamp((t - c.times[k]) / span, 0, 1);
      const a = c.values[k], b = c.values[j];
      local[c.node][c.path] = c.path === 'rotation' ? qa.fromArray(a).slerp(qb.fromArray(b), u).toArray() : a.map((v, m) => v + (b[m] - v) * u);
    }
    const world = [];
    const matrix = (i) => {
      if (!world[i]) {
        const l = local[i];
        world[i] = new THREE.Matrix4().compose(new THREE.Vector3(...l.translation), new THREE.Quaternion(...l.rotation), new THREE.Vector3(...l.scale));
        if (parent[i] != null) world[i].premultiply(matrix(parent[i]));
      }
      return world[i];
    };
    const at = (i) => new THREE.Vector3().setFromMatrixPosition(matrix(i));
    const out = Object.fromEntries(ids.map((i, k) => [NAMES[k], at(i)]));
    out.head.lerp(at(crown), 0.4);   // el centro de la cabeza, no la base del cráneo
    out.crown = at(crown);
    return out;
  };
}

const models = {};
const dir = process.argv[2];
if (!dir) throw new Error('uso: node tools/bake-clips.mjs <carpeta assets/meshy del worktree godot, ej. ../mistborn-godot/assets/meshy>');
const look = process.argv[3] === '--look' ? process.argv[4] : null;
const out = {};
for (const [name, def] of Object.entries(CLIPS)) {
  const model = models[def.file] ??= load(join(dir, `${def.file}.glb`));
  const anim = model.json.animations.find((a) => a.name === def.clip);
  if (!anim) throw new Error(`${def.file} no tiene ${def.clip}`);
  const rest = sampler(model, null)(0);
  const floor = Math.min(rest.toeL.y, rest.toeR.y), height = rest.crown.y - floor;
  const length = Math.max(...anim.samplers.map((s) => model.read(s.input).at(-1)[0]));
  const [a, b] = def.range ?? [0, 1];
  const count = Math.max(2, Math.round((b - a) * length * (def.fps ?? FPS)) + 1);
  const at = sampler(model, anim);
  let frames = Array.from({ length: count }, (_, k) => {
    const p = at((a + ((b - a) * k) / (count - 1)) * length);
    // (el modelo mira a +Z y su izquierda es +X)
    return NAMES.map((n) => [p[n].z / height, (p[n].y - floor) / height, -p[n].x / height]);
  });
  const P = NAMES.indexOf('pelvis');
  if (look === name) frames.forEach((f, k) => console.log(((a + ((b - a) * k) / (count - 1))).toFixed(2), f[P].map((v) => v.toFixed(2)).join(' ')));
  // adelante y costado: respecto de la cadera (en los lazos, de su promedio: así conserva el vaivén)
  const mean = [0, 2].map((c) => frames.reduce((s, f) => s + f[P][c], 0) / frames.length);
  frames = frames.map((f) => {
    const [df, dr] = def.kind === 'loop' || def.kind === 'idle' ? mean : [f[P][0], f[P][2]];   // ('air' y 'down': la cadera sobre la cápsula)
    const du = def.kind === 'air' ? f[P][1] - def.hips : 0;
    return f.map(([x, y, z]) => [x - df, y - du, z - dr]);
  });
  if (def.kind === 'loop' || def.kind === 'idle') {   // la punta más baja, a la altura de la punta del monigote
    const lows = frames.map((f) => Math.min(f[NAMES.indexOf('toeL')][1], f[NAMES.indexOf('toeR')][1])).sort((x, y) => x - y);
    const lift = TOE - lows[Math.floor(lows.length * 0.1)] - (def.sink ?? 0);
    frames = frames.map((f) => f.map(([x, y, z]) => [x, y + lift, z]));
  }
  const clip = { dur: +((b - a) * length).toFixed(3) };
  if (def.kind === 'loop') {
    frames.pop();   // el último repite el primero
    // cuánto avanza por ciclo: la velocidad hacia atrás del pie que apoya (la mediana), por la duración
    const back = [];
    for (const side of ['L', 'R']) {
      const T = NAMES.indexOf(`toe${side}`), low = Math.min(...frames.map((f) => f[T][1]));
      frames.forEach((f, k) => {
        const g = frames[(k + 1) % frames.length];
        if (f[T][1] < low + 0.025 && g[T][1] < low + 0.025 && g[T][0] < f[T][0]) back.push((f[T][0] - g[T][0]) / (clip.dur / frames.length));
      });
    }
    back.sort((x, y) => x - y);
    clip.stride = def.stride ?? +(back[back.length >> 1] * clip.dur).toFixed(3);
    const A = NAMES.indexOf('ankleL');
    const first = frames.reduce((best, f, k) => (f[A][0] > frames[best][A][0] ? k : best), 0);
    frames = [...frames.slice(first), ...frames.slice(0, first)];
  }
  clip.frames = frames.map((f) => f.flat().map((v) => Math.round(v * 1000) / 1000));
  out[name] = clip;
  console.log(`${name}: ${def.clip}, ${clip.frames.length} cuadros, ${clip.dur} s${clip.stride ? `, zancada ${clip.stride} (altos)` : ''}`);
}
writeFileSync(new URL('../src/character/clips.json', import.meta.url), `${JSON.stringify({ joints: NAMES, clips: out })}\n`);
