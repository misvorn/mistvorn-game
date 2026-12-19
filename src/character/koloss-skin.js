// LG2 (Gabi): el cuerpo del koloss. Los modelos de Meshy (el joven, 1,5 m; el adulto, 3 m) encima del monigote, que sigue mandando: cada
// hueso copia la dirección de sus articulaciones (como la piel de Vin, skin.js), así los gestos de LF2 y la caída son los mismos.
// Los .glb los hace tools/pack-koloss.mjs con los de la rama `godot` (assets/meshy; plan pago, nuestros). Mientras cargan se ve el monigote.
//   const skin = createKolossSkin({ man, height, age, heightAt });   cada cuadro, después del monigote: skin.update(dt, { fists })
// La malla queda como hija de `man.object` (así se infla y se va con él) y en `man.body`, para los efectos que copian el cuerpo (vfx.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import youngUrl from './koloss-joven.glb?url';
import oldUrl from './koloss-adulto.glb?url';
import { nearFade } from '../paint.js';
import { createHands, HAND } from './hands.js';
import { createKolossWeapon } from './koloss-weapon.js';

/** Hasta esta altura (m), el joven; más alto, el adulto. */
export const ADULT_FROM = 2.2;
// los ojos, en la malla en reposo (los modelos no los traen aparte): centro del izquierdo, el derecho es el espejo en x, y el radio
const EYES = { young: { at: [0.028, 1.42, 0.075], r: 0.014 }, old: { at: [0.055, 2.85, 0.19], r: 0.026 } };
let glowMap = null;
const glow = () => glowMap ??= (() => {   // (un punto de luz: blanco caliente en el centro, rojo afuera)
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,150,110,1)'); g.addColorStop(0.1, 'rgba(255,25,10,1)'); g.addColorStop(0.35, 'rgba(170,0,0,0.4)'); g.addColorStop(1, 'rgba(90,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const FIST = HAND.fist, LOOSE = [0.35, 0.5, 0.56, 0.62, 0.68, 0.05];   // (las manos sueltas, medio cerradas: pesan)

/** Tirado: cuánto bajan las caderas y el cuello (fracción del alto). */
const LIE = { hips: 0.055, neck: 0.075 };

const LIMBS = {}, HINGE = {};
for (const [side, s] of [['Left', 'L'], ['Right', 'R']]) {
  Object.assign(LIMBS, { [`${side}Arm`]: [`shoulder${s}`, `elbow${s}`], [`${side}ForeArm`]: [`elbow${s}`, `hand${s}`],
    [`${side}UpLeg`]: [`hip${s}`, `knee${s}`], [`${side}Leg`]: [`knee${s}`, `ankle${s}`], [`${side}Foot`]: [`ankle${s}`, `toe${s}`] });
  HINGE[`${side}Arm`] = [`shoulder${s}`, `elbow${s}`, `hand${s}`];
}
const LEGS = [['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'kneeL', 'ankleL'], ['RightUpLeg', 'RightLeg', 'RightFoot', 'kneeR', 'ankleR']];
const TORSO = { Hips: 0, Spine: 0.33, Spine1: 0.66, Spine2: 1 };
const REST = { pelvis: 'Hips', neck: 'Neck', hipL: 'LeftUpLeg', hipR: 'RightUpLeg', shoulderL: 'LeftArm', shoulderR: 'RightArm', kneeL: 'LeftLeg', kneeR: 'RightLeg',
  ankleL: 'LeftFoot', ankleR: 'RightFoot', toeL: 'LeftToeBase', toeR: 'RightToeBase', elbowL: 'LeftForeArm', elbowR: 'RightForeArm', handL: 'LeftHand', handR: 'RightHand' };
const FORWARD = new THREE.Vector3(0, 0, 1);

const loaded = new Map();
const load = (url) => { if (!loaded.has(url)) loaded.set(url, new GLTFLoader().loadAsync(url)); return loaded.get(url); };

const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
function frame(out, from, to, left, right) {
  y.subVectors(to, from).normalize();
  x.subVectors(right, left).addScaledVector(y, -x.dot(y)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(x, y, z.crossVectors(x, y)));
}

/** La piel: gris azulada en el joven; más azul, y con las rajaduras más rojas, cuanto más viejo (`age`, de 0 a 1). */
function hide(map, age, emissive, tall) {
  const material = nearFade(new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), { fill: 0.006, edge: 0.16, power: 3 });
  material.emissive = emissive;   // (el mismo objeto que el monigote: el destello de los golpes, hit-punch.js)
  const near = material.onBeforeCompile;
  material.userData.age = { value: age };
  material.userData.sense = { value: new THREE.Color(0, 0, 0) };   // (lo que percibe el estaño: solo en el contorno, senses.js)
  // la furia (0 a 1): la piel se desgarra y sangra; `pulse`: el latido; `wound`: dónde le pegaste estando abierto (mundo) y cuánto se le abre
  Object.assign(material.userData, { rage: { value: 0 }, pulse: { value: 0 }, up: { value: new THREE.Vector3(0, 1, 0) }, dead: { value: 0 }, wound: { value: new THREE.Vector4() },
    buried: { value: 0 },   // (muerto: la ceniza que lo va tapando, 0 a 1)
    eyeL: { value: new THREE.Vector3() }, eyeR: { value: new THREE.Vector3() }, eyeSize: { value: 0.01 }, eyeRed: { value: 0 }, eyeLit: { value: 0 },
    seed: { value: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(40) } });   // (cada koloss, sus cicatrices)
  material.onBeforeCompile = (shader) => {
    near(shader);
    const u = material.userData;
    Object.assign(shader.uniforms, { uRage: u.rage, uPulse: u.pulse, uUp: u.up, uDead: u.dead, uWound: u.wound, uSeed: u.seed, uBuried: u.buried, uEyeL: u.eyeL, uEyeR: u.eyeR, uEyeSize: u.eyeSize, uEyeRed: u.eyeRed, uEyeLit: u.eyeLit, uTall: { value: tall } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTall; varying vec3 vBind, vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position / uTall;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.uniforms.uAge = material.userData.age; shader.uniforms.uSense = material.userData.sense;
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\nuniform float uAge, uRage, uPulse, uDead; uniform vec3 uSense, uUp; uniform vec4 uWound; uniform vec3 uSeed, uEyeL, uEyeR; uniform float uEyeSize, uEyeRed, uEyeLit, uBuried; float eye = 0.0; varying vec3 vBind, vAt; float gore = 0.0, meat = 0.0;
      // una familia de cicatrices: líneas onduladas (donde el ruido pasa por 0,5), con el ancho y el lugar que cambian por la piel.
      // Devuelve la distancia a la línea (0 = en el medio del tajo) y, en y, cuánta furia hace falta para que aparezca esa
      vec2 scar(vec3 p, float k, float lean) {
        vec3 q = p - uUp * dot(p, uUp) * lean;   // (estiradas a lo largo del cuerpo o cruzadas)
        float d = abs(wNoise(q * k + (wNoise(p * k * 0.45 + 7.0) - 0.5) * 0.9) - 0.5);
        return vec2(d, wNoise(p * 6.0 + k));
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // el destello de los golpes (hit-punch.js): en un cuerpo ancho, por el contorno; entero, solo al reventar muerto
      totalEmissiveRadiance *= mix(0.06 + 0.94 * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.2), 1.0, uDead);
      totalEmissiveRadiance += uSense * 0.5 * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 4.0);
      // muerto, la ceniza lo va tapando: primero lo que mira para arriba, en manchones, hasta quedar gris como el piso
      if (uBuried > 0.001) {
        float top = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), fleck = wNoise(vBind * 90.0 + uSeed), blotch = wNoise(vBind * 14.0 + uSeed * 0.3);
        float ash = smoothstep(0.0, 0.25, uBuried * 1.6 - (1.0 - top) * 0.55 - blotch * 0.45 + 0.15) * (0.8 + 0.2 * fleck);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.28) * (0.8 + 0.4 * fleck), ash);
        totalEmissiveRadiance *= 1.0 - ash;
      }
      totalEmissiveRadiance += vec3(0.6, 0.012, 0.006) * eye * uEyeLit;   // los ojos, encendidos
      totalEmissiveRadiance += vec3(0.07, 0.002, 0.001) * meat * (0.6 + 0.4 * uPulse);   // las heridas, con la furia alta, apenas laten
      totalEmissiveRadiance += vec3(0.008, 0.0004, 0.0003) * gore * (0.75 + 0.5 * uPulse);   // (apenas, para que de noche se lea rojo y no negro)`).replace('#include <map_fragment>', `#include <map_fragment>
      vec3 raw = diffuseColor.rgb;
      float red = smoothstep(0.02, 0.1, raw.r - max(raw.g, raw.b) * 1.25), skinny = smoothstep(-0.006, 0.01, raw.b - raw.r);
      diffuseColor.rgb = mix(raw, raw * mix(vec3(0.85, 1.25, 1.75), vec3(0.7, 0.95, 1.4), uAge), skinny);
      diffuseColor.rgb = mix(diffuseColor.rgb, raw * mix(vec3(0.75, 0.9, 0.95), vec3(1.9, 0.6, 0.55), uAge), red);
      diffuseColor.rgb *= mix(1.75, 1.35, uAge);
      // los ojos se le enrojecen con la furia
      eye = 1.0 - smoothstep(0.55, 1.0, min(length(vBind - uEyeL), length(vBind - uEyeR)) / uEyeSize);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.03, 0.02), eye * uEyeRed);
      float hit = uWound.w * (1.0 - smoothstep(0.1, 0.6, length(vAt - uWound.xyz)));
      float fury = max(uRage * (1.0 + 0.05 * uPulse), hit);
      if (fury > 0.001) {
        // cicatrices: tajos finos con el centro oscuro y húmedo y el borde de piel levantada, más clara. Con más furia, más y más abiertas.
        // El patrón cambia con cada koloss (uSeed). El cuero casi no se marca.
        // Por capas, de adentro hacia afuera: costra oscura con puntos de sangre fresca, carne viva, el labio de piel levantada y pálida,
        // y el moretón azul violáceo que se pierde en la piel (con un poco de amarillo verdoso en la orilla, como uno que ya tiene días)
        vec3 p = vBind + uSeed;
        float hide = 1.0 - 0.85 * smoothstep(0.03, 0.07, raw.g - raw.b), grain = wNoise(p * 170.0), lumps = wNoise(p * 70.0), blot = wNoise(p * 24.0 + 5.0);
        float crust = 0.0, flesh = 0.0, lip = 0.0, bruise = 0.0, fringe = 0.0;
        for (int i = 0; i < 3; i++) {
          vec2 c = scar(p + float(i) * 3.1, i == 0 ? 12.0 : (i == 1 ? 16.0 : 9.0), i == 1 ? 0.5 : 0.93);
          float cut = smoothstep(0.4, 0.5, wNoise(p * 7.0 + float(i) * 11.0));   // (tajos sueltos, no una red)
          float on = smoothstep(c.y - 0.06, c.y, 0.15 + 0.75 * fury) * cut * (0.3 + 0.7 * smoothstep(0.0, 0.5, fury));   // (aparecen de a una, sin cortes duros)
          float w = (0.008 + 0.02 * fury) * (0.6 + 0.8 * lumps) * on + 1e-5, x = c.x / w;
          crust = max(crust, (1.0 - smoothstep(0.36, 0.44, x)) * on);
          flesh = max(flesh, (1.0 - smoothstep(0.58, 0.68, x)) * on);
          lip = max(lip, (1.0 - smoothstep(0.95, 1.5, x)) * smoothstep(0.6, 0.7, x) * on);
          bruise = max(bruise, (1.0 - smoothstep(1.3, 3.5 + 2.5 * blot, x)) * on * (0.55 + 0.45 * blot));
          fringe = max(fringe, smoothstep(2.5, 4.0, x) * (1.0 - smoothstep(4.0, 6.5, x)) * on * blot);
        }
        crust *= hide; flesh *= hide; lip *= hide; bruise *= hide * smoothstep(0.0, 0.35, fury); fringe *= hide * 0.5;
        // con la furia, de cicatriz vieja a herida abierta: la carne pasa de un malva apagado a rojo vivo y mojado, la costra se abre en
        // sangre fresca, el labio se inflama y alrededor la piel se enrojece. Todo sube parejo con heat (0 a 1), sin saltos
        float heat = smoothstep(0.0, 1.0, fury), heat2 = heat * heat;
        vec3 skin = diffuseColor.rgb;
        skin = mix(skin, skin * vec3(1.15, 1.1, 0.7), fringe * 0.6 * (1.0 - heat));                    // amarillo verdoso, la orilla vieja
        skin = mix(skin, skin * vec3(0.5, 0.36, 1.0) + vec3(0.006, 0.0, 0.02), bruise);                // el moretón azul violáceo
        float flush = (bruise * 0.6 + lip) * heat2;
        skin = mix(skin, skin * vec3(1.7, 0.5, 0.48) + vec3(0.04, 0.0, 0.0), flush * 0.7);             // la piel de alrededor, inflamada
        vec3 lipC = mix(raw * vec3(1.9, 1.25, 1.3) + vec3(0.08, 0.035, 0.04), raw * vec3(2.2, 0.8, 0.8) + vec3(0.14, 0.02, 0.02), heat);
        skin = mix(skin, lipC, lip);                                                                  // el labio: pálido, después hinchado y rojo
        vec3 old = mix(vec3(0.2, 0.1, 0.11), vec3(0.12, 0.06, 0.07), lumps);                           // cicatriz cerrada, malva
        vec3 raw_ = mix(vec3(0.5, 0.025, 0.02), vec3(0.3, 0.01, 0.012), lumps);                         // carne viva, roja
        skin = mix(skin, mix(old, raw_, heat) * (0.7 + 0.6 * grain), flesh);
        vec3 scab = mix(vec3(0.025, 0.007, 0.005), vec3(0.09, 0.02, 0.01), smoothstep(0.3, 0.8, grain));   // costra, casi negra
        vec3 blood = mix(vec3(0.32, 0.01, 0.012), vec3(0.14, 0.0, 0.004), grain);                         // sangre fresca
        scab = mix(scab, blood, smoothstep(0.85 - 0.75 * heat, 0.95 - 0.7 * heat, grain));                 // la costra se abre en sangre de a poco
        diffuseColor.rgb = mix(skin, scab, crust);
        vec3 nick = vec3(crust, flesh, 0.0);
        gore = max(nick.y * 0.7, nick.x * 0.4) * (0.4 + 0.6 * heat); meat = nick.y * heat2;
      }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, gore);   // (mojado)');
  };
  material.customProgramCacheKey = () => 'koloss';
  return material;
}

export function createKolossSkin({ man, height, age }) {
  const root = new THREE.Group();   // (los huesos, en el mundo y fuera de la escena: los mueve update)
  let rig = null, gone = false;
  load(height <= ADULT_FROM ? youngUrl : oldUrl).then((gltf) => { if (!gone) wear(clone(gltf.scene)); }).catch((e) => console.error('koloss.glb', e));

  function wear(model) {
    root.add(model);
    root.updateMatrixWorld(true);
    const bones = [], byName = {};
    let mesh = null;
    model.traverse((o) => { if (o.isBone) { bones.push(o); byName[o.name] = o; } if (o.isSkinnedMesh) mesh = o; });
    const at = (n) => byName[n].getWorldPosition(new THREE.Vector3());
    model.scale.multiplyScalar(height / (at('HeadTop_End').y - Math.min(at('LeftToeBase').y, at('RightToeBase').y)));
    root.updateMatrixWorld(true);
    const hands = createHands(model);
    const weapon = createKolossWeapon({ man, height, byName });   // (G26: con los huesos todavía en reposo)
    const rest = Object.fromEntries(Object.entries(REST).map(([j, b]) => [j, at(b)]));
    rest.head = rest.neck.clone().setY(rest.neck.y + 1);   // (su cuello ya va hacia adelante: derecho como el del monigote, miraba al cielo)
    const list = bones.filter((b) => !/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(b.name)).map((bone) => ({ bone, name: bone.name, local: bone.quaternion.clone(),
      world: bone.getWorldQuaternion(new THREE.Quaternion()), now: new THREE.Quaternion(), delta: new THREE.Quaternion() }));
    const entry = new Map(list.map((e) => [e.bone, e]));
    for (const e of list) { e.parent = entry.get(e.bone.parent) ?? null; e.above = e.parent ? null : e.bone.parent.getWorldQuaternion(new THREE.Quaternion()); }
    const floor = new THREE.Box3().setFromObject(model, true).min.y;
    rig = { list, rest, byName, hands, weapon,
      lift: Math.max((rest.ankleL.y + rest.ankleR.y) / 2 - floor - man.ankle, 0),   // (su tobillo es más alto que el del monigote: sin esto hunde los pies)
      pelvis0: frame(new THREE.Quaternion(), rest.pelvis, rest.neck, rest.hipL, rest.hipR).invert(),
      chest0: frame(new THREE.Quaternion(), rest.pelvis, rest.neck, rest.shoulderL, rest.shoulderR).invert() };
    // la malla cuelga del monigote; los vértices salen de los huesos, que ya están en el mundo
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const body = new THREE.SkinnedMesh(mesh.geometry, hide(mesh.material.map, age, man.material.emissive, mesh.geometry.boundingBox.getSize(new THREE.Vector3()).length()));
    body.bindMode = THREE.DetachedBindMode;
    body.bind(mesh.skeleton, new THREE.Matrix4());
    body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    mesh.removeFromParent();
    for (const o of man.object.children) if (o.isInstancedMesh && !o.userData.aura) o.visible = false;
    man.object.add(body);
    man.body = body;
    const bind = (n) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex((b) => b.name === n)]).invert());
    body.material.userData.up.value.copy(bind('Neck')).sub(bind('Hips')).normalize();
    // los ojos: dónde están (para el shader, que trabaja en la malla en reposo dividida por su tamaño) y dos puntos de luz para el frenesí
    const E = EYES[height <= ADULT_FROM ? 'young' : 'old'], size = body.material.userData.eyeSize;
    const tall = mesh.geometry.boundingBox.getSize(new THREE.Vector3()).length(), head = mesh.skeleton.bones.findIndex((b) => b.name === 'Head');
    rig.eyes = [1, -1].map((side) => new THREE.Vector3(E.at[0] * side, E.at[1], E.at[2]));
    body.material.userData.eyeL.value.copy(rig.eyes[0]).divideScalar(tall); body.material.userData.eyeR.value.copy(rig.eyes[1]).divideScalar(tall); size.value = E.r / tall;
    rig.head = { bone: mesh.skeleton.bones[head], inv: mesh.skeleton.boneInverses[head], r: E.r };
    rig.lights = rig.eyes.map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xcc2211, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      sp.visible = false; sp.renderOrder = 5; man.object.add(sp); return sp; });   // (para dónde es arriba en la malla en reposo: los tajos y la sangre van a lo largo)
    api.ready = true;
    update(0);
  }

  const pelvis = new THREE.Quaternion(), chest = new THREE.Quaternion(), swing = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const from = new THREE.Vector3(), to = new THREE.Vector3(), start = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3();
  const axis = new THREE.Vector3(), fold = new THREE.Vector3(), have = new THREE.Vector3(), want = new THREE.Vector3(), bent = {};
  const neck = new THREE.Vector3();
  let lift = 0, beat = 0, alive = 1, gone_ = 0, sink = 0;

  /** Dónde va la rodilla para que el tobillo caiga en su lugar. */
  function reach([upper, lower, tip, midJoint, endJoint]) {
    const J = man.joints, B = rig.byName;
    B[upper].getWorldPosition(start);
    const a = start.distanceTo(B[lower].getWorldPosition(mid)), b = mid.distanceTo(B[tip].getWorldPosition(end));
    dir.subVectors(J[endJoint], start); dir.y += lift;
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
    dir.normalize();
    pole.subVectors(J[midJoint], start).addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    mid.copy(start).addScaledVector(dir, along).addScaledVector(pole, Math.sqrt(Math.max(a * a - along * along, 0)));
    end.copy(start).addScaledVector(dir, d);
    (bent[upper] ??= new THREE.Vector3()).subVectors(mid, start).normalize();
    (bent[lower] ??= new THREE.Vector3()).subVectors(end, mid).normalize();
  }
  /** Gira `delta` lo justo para que a→b apunte como en el monigote (o hacia `toward`). */
  function aim(delta, a, b, toward) {
    from.subVectors(rig.rest[b], rig.rest[a]).normalize().applyQuaternion(delta);
    if (toward) to.copy(toward); else to.subVectors(man.joints[b], man.joints[a]);
    if (to.lengthSq() > 1e-8) delta.premultiply(swing.setFromUnitVectors(from, to.normalize()));
  }
  /** Gira el brazo sobre sí mismo para que el codo doble para el mismo lado. */
  function roll(delta, shoulder, elbow, hand) {
    const J = man.joints;
    axis.subVectors(J[elbow], J[shoulder]).normalize();
    want.crossVectors(axis, fold.subVectors(J[hand], J[elbow]).normalize());
    const weight = THREE.MathUtils.smoothstep(want.length(), 0.15, 0.6);
    if (!weight) return;
    have.subVectors(rig.rest[elbow], rig.rest[shoulder]).normalize().cross(FORWARD).applyQuaternion(delta);
    have.addScaledVector(axis, -have.dot(axis)).normalize();
    want.normalize();
    delta.premultiply(swing.setFromAxisAngle(axis, Math.atan2(axis.dot(fold.crossVectors(have, want)), have.dot(want)) * weight));
  }
  function pose(legs) {
    for (const e of rig.list) {   // (los padres van primero)
      const { name } = e, above = e.parent ? e.parent.now : e.above;
      if (name in TORSO) e.delta.copy(pelvis).slerp(chest, TORSO[name]);
      else if (LIMBS[name]) { aim(e.delta.copy(e.parent.delta), ...LIMBS[name], legs ? bent[name] : null); if (HINGE[name]) roll(e.delta, ...HINGE[name]); }
      else if (name === 'Neck') aim(e.delta.copy(chest), 'neck', 'head');
      else { e.delta.copy(e.parent ? e.parent.delta : pelvis); e.now.multiplyQuaternions(above, e.local); e.bone.quaternion.copy(e.local); continue; }
      e.now.multiplyQuaternions(e.delta, e.world);
      e.bone.quaternion.multiplyQuaternions(inv.copy(above).invert(), e.now);
    }
    root.updateMatrixWorld(true);
  }
  function update(dt, { fists = false, dead = false, fury = 0, lie = 0 } = {}) {
    if (!rig) return;
    const u = man.body.material.userData;
    gone_ = dead ? gone_ + dt : 0;   // (cuánto hace que murió: la ceniza en los primeros 90 s; los últimos 6 s, se hunde)
    u.buried.value = THREE.MathUtils.smoothstep(gone_, 3, 90);
    sink = lie ? THREE.MathUtils.smoothstep(gone_, lie - 6, lie) * 0.22 * height : 0;
    if (!dead) beat = (beat + dt * (0.7 + 1.1 * fury)) % 1;   // (el corazón: dos golpes y una pausa, más rápido con más furia)
    u.dead.value = dead ? 1 : 0; u.rage.value = fury;
    alive = dead ? Math.max(alive - dt, 0) : 1;   // (muerto: los ojos y el latido se apagan en un segundo)
    u.pulse.value = alive * Math.exp(-(((beat - 0.12) / 0.08) ** 2)) + 0.65 * Math.exp(-(((beat - 0.36) / 0.09) ** 2));
    const J = man.joints;
    // parado, sube lo que miden sus pies; tirado, baja y se endereza hasta apoyar el lomo, que es más ancho que el palito
    const lying = 1 - THREE.MathUtils.smoothstep(to.subVectors(J.neck, J.pelvis).normalize().y, 0.2, 0.45);
    lift = rig.lift * (1 - lying);
    neck.copy(J.neck); neck.y -= LIE.neck * height * lying;
    frame(pelvis, J.pelvis, neck, J.hipL, J.hipR).multiply(rig.pelvis0);
    frame(chest, J.pelvis, neck, J.shoulderL, J.shoulderR).multiply(rig.chest0);
    pose(false);
    root.position.add(to.subVectors(J.pelvis, rig.byName.Hips.getWorldPosition(from))); root.position.y += lift - LIE.hips * height * lying - sink;
    root.updateMatrixWorld(true);
    LEGS.forEach(reach);
    pose(true);
    rig.hands.update(dt, fists ? FIST : LOOSE, fists || rig.weapon ? FIST : LOOSE, 10);   // (G26: la derecha, cerrada en el mango)
    rig.weapon?.update();
    eyes(dt, fury, dead, u);
  }
  // los ojos: rojos de a poco con la furia; al llegar al 100 %, se encienden como dos brasas, con un fogonazo al principio
  let frenzy = 0, flare = 0;
  const eyeAt = new THREE.Vector3(), ahead = new THREE.Vector3(), headQ = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  function eyes(dt, fury, dead, u) {
    const on = fury >= 1 && !dead;
    if (on && frenzy === 0) flare = 1;
    frenzy = THREE.MathUtils.clamp(frenzy + (on ? dt / 0.15 : -dt / (dead ? 1 : 0.6)), 0, 1); flare = Math.max(flare - dt / 0.7, 0);
    u.eyeRed.value = alive * Math.min(fury * 1.1, 1);
    u.eyeLit.value = 0.25 * fury * fury * alive + frenzy * (1.4 + 0.5 * u.pulse.value) + 2.5 * flare;
    const show = frenzy > 0.01;
    rig.head.bone.updateMatrixWorld(true);
    m4.multiplyMatrices(rig.head.bone.matrixWorld, rig.head.inv);
    ahead.set(0, 0, 1).transformDirection(m4);   // (hacia adelante de la cara, para que la luz no quede adentro de la cabeza)
    man.body.updateMatrixWorld(true);
    rig.eyes.forEach((e, i) => {
      const sp = rig.lights[i]; sp.visible = show; if (!show) return;
      eyeAt.copy(e).applyMatrix4(m4).addScaledVector(ahead, rig.head.r * 0.8).applyMatrix4(man.body.matrixWorld);
      sp.position.copy(man.object.worldToLocal(eyeAt));
      const k = rig.head.r * (4.5 + 1.2 * u.pulse.value + 7 * flare) * frenzy * man.object.getWorldScale(ahead).x ** -1;
      sp.scale.set(k * 1.6, k, 1);
      sp.material.opacity = Math.min(frenzy * (0.85 + 0.15 * u.pulse.value) + flare, 1);
    });
  }
  const api = { ready: false, update, dispose() { gone = true; rig?.weapon?.dispose(); for (const sp of rig?.lights ?? []) { sp.removeFromParent(); sp.material.dispose(); } man.body?.material.dispose(); man.body?.skeleton.dispose(); } };
  return api;
}
