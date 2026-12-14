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

/** Hasta esta altura (m), el joven; más alto, el adulto. */
export const ADULT_FROM = 2.2;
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
  material.userData.rage = { value: 0 };   // (la furia: cuánto arden las rajaduras, 0 a 2; la mueve rage() en vfx.js)
  material.onBeforeCompile = (shader) => {
    near(shader);
    shader.uniforms.uRage = material.userData.rage; shader.uniforms.uTall = { value: tall };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTall; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position / uTall;');
    shader.uniforms.uAge = material.userData.age; shader.uniforms.uSense = material.userData.sense;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAge, uRage; uniform vec3 uSense; varying vec3 vBind;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uSense * 0.5 * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 4.0);
      if (uRage > 0.001) {   // la furia: brasa adentro de las rajaduras (las de la textura, sin el cuero, y unas venas finas que en calma no se ven)
        vec3 b = vBind * 26.0 + (wNoise(vBind * 60.0) - 0.5) * 0.9;
        float vein = (1.0 - smoothstep(0.0, 0.05, abs(wNoise(b) - 0.5))) * smoothstep(0.42, 0.62, wNoise(vBind * 13.0 + 4.0));
        float crack = max(red * (1.0 - smoothstep(0.012, 0.035, raw.g - raw.b)), vein * skinny * mix(0.9, 0.5, uAge));
        totalEmissiveRadiance += min(uRage, 1.3) * vec3(0.62, 0.028 + 0.03 * max(uRage - 0.8, 0.0), 0.004) * crack;   // (rojo brasa: más fuerte, el tono lo lava a rosa)
        diffuseColor.rgb *= 1.0 - 0.7 * crack * min(uRage, 1.0);
      }`).replace('#include <map_fragment>', `#include <map_fragment>
      vec3 raw = diffuseColor.rgb;
      float red = smoothstep(0.02, 0.1, raw.r - max(raw.g, raw.b) * 1.25), skinny = smoothstep(-0.006, 0.01, raw.b - raw.r);
      diffuseColor.rgb = mix(raw, raw * mix(vec3(0.85, 1.25, 1.75), vec3(0.7, 0.95, 1.4), uAge), skinny);
      diffuseColor.rgb = mix(diffuseColor.rgb, raw * mix(vec3(0.75, 0.9, 0.95), vec3(1.9, 0.6, 0.55), uAge), red);
      diffuseColor.rgb *= mix(1.75, 1.35, uAge);`);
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
    const rest = Object.fromEntries(Object.entries(REST).map(([j, b]) => [j, at(b)]));
    rest.head = rest.neck.clone().setY(rest.neck.y + 1);   // (su cuello ya va hacia adelante: derecho como el del monigote, miraba al cielo)
    const list = bones.filter((b) => !/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(b.name)).map((bone) => ({ bone, name: bone.name, local: bone.quaternion.clone(),
      world: bone.getWorldQuaternion(new THREE.Quaternion()), now: new THREE.Quaternion(), delta: new THREE.Quaternion() }));
    const entry = new Map(list.map((e) => [e.bone, e]));
    for (const e of list) { e.parent = entry.get(e.bone.parent) ?? null; e.above = e.parent ? null : e.bone.parent.getWorldQuaternion(new THREE.Quaternion()); }
    const floor = new THREE.Box3().setFromObject(model, true).min.y;
    rig = { list, rest, byName, hands,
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
    api.ready = true;
    update(0);
  }

  const pelvis = new THREE.Quaternion(), chest = new THREE.Quaternion(), swing = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const from = new THREE.Vector3(), to = new THREE.Vector3(), start = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3();
  const axis = new THREE.Vector3(), fold = new THREE.Vector3(), have = new THREE.Vector3(), want = new THREE.Vector3(), bent = {};
  const neck = new THREE.Vector3();
  let lift = 0;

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
  function update(dt, { fists = false } = {}) {
    if (!rig) return;
    const J = man.joints;
    // parado, sube lo que miden sus pies; tirado, baja y se endereza hasta apoyar el lomo, que es más ancho que el palito
    const lying = 1 - THREE.MathUtils.smoothstep(to.subVectors(J.neck, J.pelvis).normalize().y, 0.2, 0.45);
    lift = rig.lift * (1 - lying);
    neck.copy(J.neck); neck.y -= LIE.neck * height * lying;
    frame(pelvis, J.pelvis, neck, J.hipL, J.hipR).multiply(rig.pelvis0);
    frame(chest, J.pelvis, neck, J.shoulderL, J.shoulderR).multiply(rig.chest0);
    pose(false);
    root.position.add(to.subVectors(J.pelvis, rig.byName.Hips.getWorldPosition(from))); root.position.y += lift - LIE.hips * height * lying;
    root.updateMatrixWorld(true);
    LEGS.forEach(reach);
    pose(true);
    rig.hands.update(dt, fists ? FIST : LOOSE, fists ? FIST : LOOSE, 10);
  }
  const api = { ready: false, update, dispose() { gone = true; man.body?.material.dispose(); man.body?.skeleton.dispose(); } };
  return api;
}
