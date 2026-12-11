// Vin's rigged mesh in place of the stickman. On the ground (standing, walking, running, sprinting, sneaking) she plays
// her own clips on her own skeleton. For everything else (jumps, parkour, flight, ragdoll, powers) each bone is turned
// to follow the stickman's joints. The two are blended. The stickman stays as the diagnostic view.
//   const skin = createSkin({ scene, man, height });  skin.toggle() / V key;  skin.update() after man.update
// vin.glb is made by tools/pack-hero.mjs from the godot branch's assets/meshy/Vin.glb (Meshy, paid plan: ours; G1),
// already 1.70 m tall in the file (G2).
// Fingers are posed by hands.js.
// shortcut: forearm twist and dash after-images still follow the rest pose / the stickman; fix when art asks.
import * as THREE from 'three';
import { rimLight } from '../paint.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import url from './vin.glb?url';
import cloakUrl from './mistcloak.glb?url';
import { flags } from '../flags.js';
import { createCloak } from './cloak.js';
import { createVialBelt } from './vial-belt.js';
import { createMoves, timed, MOVES, MOVE_CLIPS, WATCH_TIME, GET_UP } from './moves.js';
import { GESTURES, SKILL_OF, SKILLS } from './gestures.js';
import { createPerformer } from './perform.js';
import { createHands, HAND } from './hands.js';

/** Bone -> [joint it starts at, joint it points to]. Torso, neck and head are handled apart. */
const LIMBS = {};
for (const [side, s] of [['Left', 'L'], ['Right', 'R']]) {
  Object.assign(LIMBS, {
    [`${side}Arm`]: [`shoulder${s}`, `elbow${s}`], [`${side}ForeArm`]: [`elbow${s}`, `hand${s}`],
    [`${side}UpLeg`]: [`hip${s}`, `knee${s}`], [`${side}Leg`]: [`knee${s}`, `ankle${s}`], [`${side}Foot`]: [`ankle${s}`, `toe${s}`],
  });
}
/** Two-bone chains whose end must land on the stickman's joint although Vin's lengths differ: the legs always, the arms
 * only while the hands hold on to something. Free arms just copy the directions, or the elbows would bend to make up. */
const CHAINS = ['L', 'R'].flatMap((s) => {
  const side = s === 'L' ? 'Left' : 'Right';
  return [[`${side}Arm`, `${side}ForeArm`, `${side}Hand`, `elbow${s}`, `hand${s}`, true], [`${side}UpLeg`, `${side}Leg`, `${side}Foot`, `knee${s}`, `ankle${s}`]];
});
/** Her own ground gaits. */
const NATIVE = { idle: 'Idle_11', walk: 'Walking', run: 'Running', sprint: 'Lean_Forward_Sprint', sneak: 'Sneaky_Walk' };
const UP = new THREE.Vector3(0, 1, 0);
const SPRINT_STRIDE = 3.1;   // longer than the clip's own (2.55 m): shorter steps at 9 m/s looked frantic and weak
/** How much of the chest's turn (against the hips') each torso bone takes. */
const TORSO = { Hips: 0, Spine: 0.33, Spine1: 0.66, Spine2: 1 };
/** Upper arm -> its joints, to roll it so the mesh's elbow folds the way the stickman's does. */
const HINGE = { LeftArm: ['shoulderL', 'elbowL', 'handL'], RightArm: ['shoulderR', 'elbowR', 'handR'] };
const GRIP = new Set(['colgado', 'trepar']);
const FORWARD = new THREE.Vector3(0, 0, 1);   // in the rest pose the elbows fold forwards
const REST = { pelvis: 'Hips', neck: 'Neck', hipL: 'LeftUpLeg', hipR: 'RightUpLeg', shoulderL: 'LeftArm', shoulderR: 'RightArm',
  kneeL: 'LeftLeg', kneeR: 'RightLeg', ankleL: 'LeftFoot', ankleR: 'RightFoot', toeL: 'LeftToeBase', toeR: 'RightToeBase',
  elbowL: 'LeftForeArm', elbowR: 'RightForeArm', handL: 'LeftHand', handR: 'RightHand' };

const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
/** The orientation of a body part from its up axis and its left-to-right line. */
function frame(out, from, to, left, right) {
  y.subVectors(to, from).normalize();
  x.subVectors(right, left).addScaledVector(y, -x.dot(y)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(x, y, z.crossVectors(x, y)));
}

export function createSkin({ scene, man, height, on = false }) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  let rig = null, fingers = null, wanted = on, belt = null;

  // a half-loaded Vin must never take the frame loop down: on any failure the stickman stays
  const fail = (e) => { rig = null; api.ready = false; api.error = e.message ?? String(e); console.error('vin.glb', e); show(); };
  new GLTFLoader().load(url, (gltf) => { try { wearModel(gltf); } catch (e) { fail(e); } }, undefined, fail);

  function wearModel(gltf) {
    const model = gltf.scene;
    root.add(model);
    model.updateMatrixWorld(true);
    fingers = createHands(model);   // before any clip poses the bones
    const bones = [];
    model.traverse((o) => {
      if (o.isBone) bones.push(o);
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; rimLight(o.material); }
    });
    const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
    const need = [...Object.values(REST), ...Object.keys(TORSO), 'Head', 'HeadTop_End'];
    const lost = need.filter((n) => !byName[n]);
    if (lost.length) throw new Error(`vin.glb is missing bones: ${lost}`);
    const at = (n) => byName[n].getWorldPosition(new THREE.Vector3());
    // the same measure bake-clips.mjs uses: crown to the lowest toe is the stickman's height
    model.scale.multiplyScalar(height / (at('HeadTop_End').y - Math.min(at('LeftToeBase').y, at('RightToeBase').y)));
    model.updateMatrixWorld(true);
    if (cloakOn) wearCloak(model, byName);
    belt = createVialBelt(model, byName);   // G6: los frascos en la cadera
    const rest = Object.fromEntries(Object.entries(REST).map(([j, b]) => [j, at(b)]));
    rest.head = at('Head').lerp(at('HeadTop_End'), 0.4);
    const list = bones.map((bone) => ({ bone, local: bone.quaternion.clone(), world: bone.getWorldQuaternion(new THREE.Quaternion()),
      now: new THREE.Quaternion(), delta: new THREE.Quaternion(), clipQ: bone.quaternion.clone(),
      shownQ: bone.quaternion.clone(), fromQ: bone.quaternion.clone() }));
    const entry = new Map(list.map((e) => [e.bone, e]));
    for (const e of list) {
      e.parent = entry.get(e.bone.parent) ?? null;
      e.above = e.parent ? null : e.bone.parent.getWorldQuaternion(new THREE.Quaternion());
      e.twin = entry.get(byName[e.bone.name.replace(/^(Left|Right)/, (s) => (s === 'Left' ? 'Right' : 'Left'))]);
      e.posed = new THREE.Quaternion();
      e.turned = new THREE.Quaternion();
    }
    for (const s of ['Left', 'Right']) {   // which way each hand's fingers point, in the hand's own axes
      const e = entry.get(byName[`${s}Hand`]);
      e.finger = byName[`${s}Hand`].getWorldPosition(new THREE.Vector3()).sub(byName[`${s}ForeArm`].getWorldPosition(new THREE.Vector3())).normalize()
        .applyQuaternion(e.world.clone().invert());
    }
    rig = {
      list, rest, byName, floor: Math.min(rest.toeL.y, rest.toeR.y),
      pelvis0: frame(new THREE.Quaternion(), rest.pelvis, rest.neck, rest.hipL, rest.hipR).invert(),
      chest0: frame(new THREE.Quaternion(), rest.pelvis, rest.neck, rest.shoulderL, rest.shoulderR).invert(),
    };
    rig.model = model;
    rig.hipsRest = byName.Hips.position.clone();
    rig.hipsAt = new THREE.Vector3();
    rig.clips = Object.fromEntries(Object.entries(NATIVE).map(([key, name]) => [key, prepare(gltf.animations.find((a) => a.name === name), name)]));
    rig.moves = Object.fromEntries([...MOVE_CLIPS, ...Object.values(GESTURES).flatMap((g) => g.clip ?? [])].map((name) => [name, prepare(gltf.animations.find((a) => a.name === name), name)]));
    api.ready = true;
    show();
    api.update();
  }

  /** G5 (?capa, o puesta desde el inventario, G10, y recordada): la capa de bruma. El cuello va atado a los huesos (tools/blender/fit_mistcloak.py); las
   * tiras se simulan (cloak.js) y usan su misma tela. Se arma en la pose de reposo, ya escalada. */
  let cloak = null, cloakOn = flags.has('capa') || localStorage.getItem('capa') === '1';
  function wearCloak(model, byName) {
    cloak = createCloak(byName);
    cloak.collar = [];
    scene.add(cloak.mesh);
    new GLTFLoader().load(cloakUrl, (g) => {
      const meshes = [];
      g.scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
      for (const o of meshes) {
        const body = model.getObjectByProperty('isSkinnedMesh', true);
        o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
        body.parent.add(o);
        o.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => byName[b.name]), o.skeleton.boneInverses), o.bindMatrix);
        cloak.useFabric(o.material.map);
        rimLight(o.material, 0.5);
        cloak.collar.push(o);
      }
      show();
    }, undefined, (e) => console.error('mistcloak.glb', e));
  }

  const pelvis = new THREE.Quaternion(), chest = new THREE.Quaternion(), swing = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const from = new THREE.Vector3(), to = new THREE.Vector3();

  const bent = {};   // bone -> direction solved by reach()
  const start = new THREE.Vector3(), mid = new THREE.Vector3(), end = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3();

  /** Two-bone IK: where the knee or elbow goes so the chain ends on its joint, bending towards the stickman's. */
  function reach([upper, lower, tip, midJoint, endJoint], joints = man.joints) {
    rig.byName[upper].getWorldPosition(start);
    const a = start.distanceTo(rig.byName[lower].getWorldPosition(mid)), b = mid.distanceTo(rig.byName[tip].getWorldPosition(end));
    dir.subVectors(joints[endJoint], start);
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
    dir.normalize();
    pole.subVectors(joints[midJoint], start);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    mid.copy(start).addScaledVector(dir, along).addScaledVector(pole, Math.sqrt(Math.max(a * a - along * along, 0)));
    end.copy(start).addScaledVector(dir, d);
    (bent[upper] ??= new THREE.Vector3()).subVectors(mid, start).normalize();
    (bent[lower] ??= new THREE.Vector3()).subVectors(end, mid).normalize();
  }

  /** Turns `delta` the least needed so the rest direction a->b ends up pointing along `toward` (or the joints a->b). */
  function aim(delta, a, b, toward) {
    from.subVectors(rig.rest[b], rig.rest[a]).normalize().applyQuaternion(delta);
    if (toward) to.copy(toward); else to.subVectors(man.joints[b], man.joints[a]);
    if (to.lengthSq() > 1e-8) delta.premultiply(swing.setFromUnitVectors(from, to.normalize()));
    return delta;
  }

  const axis = new THREE.Vector3(), fold = new THREE.Vector3(), have = new THREE.Vector3(), want = new THREE.Vector3();
  /** Turns the upper arm about itself so its elbow hinge matches the stickman's; fades out as the arm straightens. */
  function roll(delta, shoulder, elbow, hand) {
    const J = man.joints;
    axis.subVectors(J[elbow], J[shoulder]).normalize();
    want.crossVectors(axis, fold.subVectors(J[hand], J[elbow]).normalize());
    const weight = THREE.MathUtils.smoothstep(want.length(), 0.15, 0.6);   // sine of the elbow's fold
    if (!weight) return;
    have.subVectors(rig.rest[elbow], rig.rest[shoulder]).normalize().cross(FORWARD).applyQuaternion(delta);
    have.addScaledVector(axis, -have.dot(axis)).normalize();
    want.normalize();
    const turn = Math.atan2(axis.dot(fold.crossVectors(have, want)), have.dot(want));
    delta.premultiply(swing.setFromAxisAngle(axis, turn * weight));
  }

  const sample = new THREE.Quaternion(), spot = new THREE.Vector3();
  /** Adds `clip` at the fraction `u` of its length, weighted, into each bone's `clipQ` and into `hipsAt` (armature space). */
  function add(clip, u, weight, sum) {
    const t = (((u % 1) + 1) % 1) * clip.duration, k = weight / (sum + weight);
    for (const track of clip.tracks) {
      const v = track.interpolant.evaluate(t);
      if (track.position) rig.hipsAt.lerp(spot.fromArray(v), k); else track.entry.clipQ.slerp(sample.fromArray(v), k);
    }
    return sum + weight;
  }

  /** Reads a clip's tracks and measures it on Vin: how far one cycle travels, where it starts and how high it stands. */
  function prepare(anim, name) {
    if (!anim) throw new Error(`vin.glb is missing the clip ${name}`);
    const tracks = [];
    for (const track of anim.tracks) {
      const [bone, property] = track.name.split('.'), e = rig.list.find((x) => x.bone.name === bone);
      if (!e || property === 'scale' || (property === 'position' && bone !== 'Hips')) continue;
      tracks.push({ entry: e, position: property === 'position', interpolant: track.createInterpolant() });
    }
    const clip = { duration: anim.duration, tracks };
    const hips = rig.byName.Hips, toes = ['LeftToeBase', 'RightToeBase'].map((n) => rig.byName[n]), N = 90;
    const frames = Array.from({ length: N }, (_, i) => {
      rig.hipsAt = new THREE.Vector3();
      add(clip, i / N, 1, 0);
      for (const t of tracks) if (!t.position) t.entry.bone.quaternion.copy(t.entry.clipQ);
      hips.position.copy(rig.hipsAt);
      root.position.set(0, 0, 0);
      root.updateMatrixWorld(true);
      const h = hips.getWorldPosition(new THREE.Vector3());
      return { hips: h, toes: toes.map((b) => b.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(0, 0, h.z))) };
    });
    const lows = frames.map((f) => Math.min(f.toes[0].y, f.toes[1].y)).sort((a, b) => a - b);
    clip.lift = rig.floor - lows[Math.floor(N * 0.1)];
    const back = [];
    for (const side of [0, 1]) {
      const low = Math.min(...frames.map((f) => f.toes[side].y));
      frames.forEach((f, i) => {
        const g = frames[(i + 1) % N];
        if (f.toes[side].y < low + 0.04 && g.toes[side].y < low + 0.04 && g.toes[side].z < f.toes[side].z) back.push((f.toes[side].z - g.toes[side].z) * N);
      });
    }
    back.sort((a, b) => a - b);
    clip.stride = back[back.length >> 1] ?? 1;   // metres per cycle
    clip.start = frames.reduce((best, f, i) => (f.toes[0].z > frames[best].toes[0].z ? i : best), 0) / N;
    const high = (f) => Math.max(f.toes[0].y, f.toes[1].y);
    clip.hold = frames.reduce((best, f, i) => (high(f) < high(frames[best]) ? i : best), 0) / N;   // both feet down
    hips.position.copy(rig.hipsRest);
    return clip;
  }

  const director = createMoves(), log = new Set();
  const smooth = { move: 0, run: 0, sprint: 0, sneak: 0, yaw: 0, rise: 0, soar: 0, sink: 0, swim: 0, stroke: 0 };
  const TURN = 16, AIM_TURN = 24;   // radians per second her body turns, at most (a coin leaves at once)
  let pointed = null, backing = false;   // where her hips go while she aims, and whether that means walking backwards
  let heading = 0, cycle = 0, idleTime = 0, sneakAt = 0, lastYaw = 0, lastPace = 0, bank = 0, pitch = 0, gazeAt = 0, gazeUp = 0;
  let cut = false, left = 0, stale = false, gather = 0, lastY = 0, backed = false, grabbed = false, toAnchor = null, lap = 0;
  const towards = (key, goal, rate, dt) => (smooth[key] += (goal - smooth[key]) * (1 - Math.exp(-rate * dt)));
  const turn = new THREE.Quaternion(), local = new THREE.Quaternion(), side = new THREE.Vector3(), ahead = new THREE.Vector3();
  const hipsTo = new THREE.Vector3(), hands = new THREE.Vector3(), hand = new THREE.Vector3();
  // inertial blend: when the source of the pose changes, what was on screen fades out over the new one, whatever both are
  let key = 'follow', fade = 0, fadeRate = 10;
  const shownHips = new THREE.Vector3(), fromHips = new THREE.Vector3();

  /** Writes into the bones the clips summed in `clipQ` and `hipsAt`, with her hips at the world point `place(clipHips)`. */
  function wear(place) {
    const hips = rig.byName.Hips, above = entryOf(hips).above;
    turn.setFromAxisAngle(UP, smooth.yaw);
    for (const e of rig.list) e.bone.quaternion.copy(e.clipQ);
    hips.quaternion.copy(local.copy(above).invert().multiply(turn).multiply(above).multiply(entryOf(hips).clipQ));
    hips.position.copy(rig.hipsAt);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const at = hips.getWorldPosition(new THREE.Vector3());   // the clip's hips, in its own space
    hips.position.copy(rig.hipsRest);
    root.updateMatrixWorld(true);
    root.position.add(place(at).sub(hips.getWorldPosition(spot)));
    root.updateMatrixWorld(true);
  }

  const reset = () => { for (const e of rig.list) e.clipQ.copy(e.local); rig.hipsAt.set(0, 0, 0); };

  /** Idle, walk, run, sprint and sneak, mixed by speed, with the feet in step with the distance covered. */
  function ground(dt, { body, speed, crouch }) {
    towards('move', THREE.MathUtils.smoothstep(speed, 0.1, 1.1), 8, dt);
    towards('run', THREE.MathUtils.smoothstep(speed, 1.9, 4), 8, dt);
    towards('sprint', backing ? 0 : THREE.MathUtils.smoothstep(speed, 6.3, 8.8), 6, dt);   // nobody sprints backwards
    towards('sneak', crouch ? 1 : 0, 8, dt);
    const { clips } = rig, { move, run, sprint, sneak } = smooth, up = 1 - sneak;
    const gaits = [[clips.walk, up * (1 - run)], [clips.run, up * run * (1 - sprint)], [clips.sprint, up * run * sprint], [clips.sneak, sneak]];
    const stride = gaits.reduce((a, [clip, w]) => a + (clip === clips.sprint ? SPRINT_STRIDE : clip.stride) * w, 0);
    cycle = (cycle + ((backing ? -1 : 1) * speed * dt) / stride + 1) % 1;   // backwards, the same steps in reverse
    idleTime += dt;
    // stopped while sneaking, she settles on the frame with both feet down instead of freezing mid-step
    const gap = (speed > 0.15 ? clips.sneak.start + cycle : clips.sneak.hold) - sneakAt;
    sneakAt += (gap - Math.round(gap)) * (1 - Math.exp(-(speed > 0.15 ? 14 : 5) * dt));
    reset();
    let sum = 0, lift = 0;
    const mix = [[clips.idle, idleTime / clips.idle.duration, up * (1 - move)],
      ...gaits.map(([clip, w]) => (clip === clips.sneak ? [clip, sneakAt, w] : [clip, clip.start + cycle, w * move]))];
    for (const [clip, u, w] of mix) if (w > 0.001) { sum = add(clip, u, w, sum); lift += clip.lift * w; }
    lift /= sum;
    wear((at) => hipsTo.set(at.x, at.y + lift, 0).applyAxisAngle(UP, smooth.yaw).add(body));
  }

  /** Left for right: each bone takes its twin's turn from the rest pose, reflected across her middle. */
  function mirror() {
    for (const e of rig.list) {   // (parents come first)
      e.posed.multiplyQuaternions(e.parent ? e.parent.posed : e.above, e.clipQ);
      e.turned.copy(e.posed).multiply(inv.copy(e.world).invert());
    }
    for (const e of rig.list) {
      const t = e.twin.turned;
      e.posed.set(t.x, -t.y, -t.z, t.w).multiply(e.world);
      e.clipQ.copy(inv.copy(e.parent ? e.parent.posed : e.above).invert()).multiply(e.posed);
    }
  }

  const bq = new THREE.Quaternion(), pq = new THREE.Quaternion(), rq = new THREE.Quaternion(), none = new THREE.Quaternion();
  /** Turns a bone in world space by `delta`, as much as `w`. */
  function twist(name, delta, w) {
    const bone = rig.byName[name];
    bone.parent.getWorldQuaternion(pq);
    bone.getWorldQuaternion(bq).premultiply(rq.copy(none).slerp(delta, w));
    bone.quaternion.copy(pq.invert().multiply(bq));
    bone.updateMatrixWorld(true);
  }

  const performer = createPerformer({
    bone: (n) => rig.byName[n], root, reach, twist, bent,
    bind: (side) => {
      const s = side[0], held = (n) => rig.list.find((e) => e.bone === rig.byName[`${side}${n}`]).world;
      return { upper: rig.rest[`elbow${s}`].clone().sub(rig.rest[`shoulder${s}`]).normalize(), lower: rig.rest[`hand${s}`].clone().sub(rig.rest[`elbow${s}`]).normalize(),
        arm: held('Arm'), fore: held('ForeArm'), hand: held('Hand') };
    },
  });

  /** Waiting: she raises her left wrist, reads it, looks around, reads it again, taps a foot and lets it down. */
  const aimed = { elbow: new THREE.Vector3(), wrist: new THREE.Vector3() }, swung = new THREE.Quaternion();
  function watch(t) {
    const ease = THREE.MathUtils.smoothstep;
    const w = ease(t, 0, 0.6) * (1 - ease(t, WATCH_TIME - 0.8, WATCH_TIME - 0.05)), away = ease(t, 1.7, 2.1) * (1 - ease(t, 2.8, 3.2));
    const s = height / 1.7, ahead = new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, smooth.yaw), left = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, smooth.yaw);
    const chestAt = rig.byName.Spine2.getWorldPosition(new THREE.Vector3());
    // forearm level across the body, below the chest, so she has to look down at it
    aimed.wrist.copy(chestAt).addScaledVector(ahead, 0.3 * s).addScaledVector(left, -0.04 * s).addScaledVector(UP, -0.14 * s);
    aimed.elbow.copy(chestAt).addScaledVector(left, 0.5 * s).addScaledVector(UP, -0.2 * s);
    reach(['LeftArm', 'LeftForeArm', 'LeftHand', 'elbow', 'wrist'], aimed);
    for (const [bone, child] of [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']]) {
      const now = rig.byName[child].getWorldPosition(new THREE.Vector3()).sub(rig.byName[bone].getWorldPosition(new THREE.Vector3())).normalize();
      twist(bone, swung.setFromUnitVectors(now, bent[bone]), w);
    }
    for (const bone of ['Neck', 'Head']) {
      twist(bone, swung.setFromAxisAngle(left, 0.27 * (1 - away) - 0.08 * away), w);
      twist(bone, swung.setFromAxisAngle(UP, 0.12 * (1 - away) - 0.42 * away), w);
    }
    if (t > 2 && t < 4) twist('RightFoot', swung.setFromAxisAngle(left, -0.35 * Math.max(Math.sin(t * 13), 0)), w);
  }

  const LEGS = ['LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
  let raised = 0;
  /** Over an obstacle whose top is at `lip`, raises her as much as this pose needs for hips and legs to pass above it. */
  function clear(move, lip, dt) {
    const hips = rig.byName.Hips.getWorldPosition(new THREE.Vector3()).y;
    const below = Math.max(0.24, hips - Math.min(...LEGS.map((b) => rig.byName[b].getWorldPosition(spot).y)));
    const over = THREE.MathUtils.smoothstep(move.p, 0.04, 0.32) * (move.kind === 'mantle' ? 1 : 1 - THREE.MathUtils.smoothstep(move.p, 0.68, 0.96));
    const need = THREE.MathUtils.clamp(lip + below + 0.07 - hips, -0.4, 1) * over;
    raised = move.time <= dt ? need : raised + (need - raised) * (1 - Math.exp(-22 * dt));
    root.position.y += raised;
    root.updateMatrixWorld(true);
  }

  const probe = new THREE.Vector3(), downward = new THREE.Vector3(0, -1, 0), lifted = [0, 0];
  let over = 0;
  /** Over an obstacle, a leg that would go into it tucks up over it instead: knee, shin, ankle and toe are each held
   * above whatever is under them. */
  function tuck(dt, { cast, body }) {
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    ['Left', 'Right'].forEach((side, i) => {
      const upper = `${side}UpLeg`, lower = `${side}Leg`, tip = `${side}Foot`;
      const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
      const knee = where(lower), ankle = where(tip), toe = where(`${side}ToeBase`);
      let need = 0;
      for (const point of [knee, knee.clone().lerp(ankle, 0.5), ankle, toe]) {
        for (const lead of [0, 0.18]) {   // a bit ahead too, so the leg is already up when it gets to the edge
          const hit = cast(probe.set(point.x + ahead.x * lead, body.y + 1.6, point.z + ahead.z * lead), downward, 2.4);
          if (hit && hit.point.y < point.y + 0.7) need = Math.max(need, hit.point.y + 0.11 - point.y);
        }
      }
      lifted[i] += (need - lifted[i]) * (1 - Math.exp(-(need > lifted[i] ? 40 : 12) * dt));
      if (lifted[i] < 0.005) return;
      const hip = where(upper), flat = rig.byName[tip].getWorldQuaternion(new THREE.Quaternion());
      aimed.wrist.copy(ankle).y += lifted[i];
      aimed.elbow.copy(knee).addScaledVector(ahead, 0.25).y += lifted[i];
      reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
      for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), 1);
      const foot = rig.byName[tip];
      foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flat));
      foot.updateMatrixWorld(true);
    });
  }

  /** How far her left toe is ahead of her right one (metres, along the way she faces). */
  function lead() {
    const l = rig.byName.LeftToeBase.getWorldPosition(new THREE.Vector3()), r = rig.byName.RightToeBase.getWorldPosition(hand);
    return l.sub(r).dot(ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw));
  }

  /** Actions that start from a stride: they are mirrored if that is what keeps the same foot in front. */
  const MATCHED = new Set(['stop', 'slide', 'roll', 'land', 'landRoll', 'hurdle', 'hardLand']);
  const entering = { key: null, flip: false, turn: 0 };
  let stance = 0;
  /** Looks at the clip's first frame once, when the action starts. */
  function enter(move, clip, u) {
    if (entering.key === move.key) return;
    entering.key = move.key; entering.flip = false;
    reset();
    add(clip, u, 1, 0);
    if (move.mirror) mirror();
    wear(() => hipsTo.set(0, 1, 0));
    if (MATCHED.has(move.kind)) {
      const first = lead();
      entering.flip = Math.abs(first) > 0.12 && Math.abs(stance) > 0.12 && Math.sign(first) !== Math.sign(stance);
    }
    // which way her head lies from her hips, against the way she faces
    const head = rig.byName.Head.getWorldPosition(new THREE.Vector3()).sub(rig.byName.Hips.getWorldPosition(hand));
    entering.turn = Math.atan2(head.x, head.z) - smooth.yaw;
  }

  const lie = { at: 0, faceDown: false };
  /** While she is down: which way she lies and whether on her front (the get-up clip has to match). */
  function lying({ impact }) {
    if (impact?.kind !== 'hurt' || impact.t > GET_UP) return;
    const at = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    const spine = at('Neck').sub(at('Hips'));
    lie.at = Math.atan2(spine.x, spine.z);
    lie.faceDown = spine.cross(at('RightArm').sub(at('LeftArm'))).y < 0;
  }

  /** Turns the whole pose so her hips face `smooth.yaw`, whatever heading the clip itself has. */
  function square() {
    const hips = rig.byName.Hips.getWorldPosition(new THREE.Vector3());
    side.subVectors(rig.byName.LeftUpLeg.getWorldPosition(hand), rig.byName.RightUpLeg.getWorldPosition(spot));
    const off = wrap(smooth.yaw - Math.atan2(-side.z, side.x));
    swung.setFromAxisAngle(UP, off);
    root.quaternion.premultiply(swung);
    root.position.sub(hips).applyQuaternion(swung).add(hips);
    root.updateMatrixWorld(true);
  }

  /** One of the actions of moves.js, fitted to where the stickman (and so the controller) really is. */
  function action(move, { body, lip, grip }, dt) {
    const watching = move.name === 'watch', clip = watching ? rig.clips.idle : rig.moves[move.name];
    let u = move.u ?? move.time / clip.duration;
    if (move.whole && (watching ? move.time >= WATCH_TIME : u >= 0.99)) director.rest();
    if (move.loop || watching) u %= 1;
    u = Math.min(u, 0.999);
    enter(move, clip, u);
    const flipped = move.mirror !== entering.flip;
    log.add(`${move.kind}:${move.name}${flipped ? ':mirror' : ''}`);
    const J = man.joints, rising = move.kind === 'upBack' || move.kind === 'upProne';
    if (rising) {   // she gets up from where and how the ragdoll lies, then turns back to her heading
      const lies = lie.at - entering.turn, back = THREE.MathUtils.smoothstep(move.p, 0.55, 1);
      smooth.yaw = lies + wrap(heading - lies) * back;
    }
    reset();
    add(clip, u, 1, 0);
    if (flipped) mirror();
    wear((at) => (rising ? hipsTo.set(body.x, body.y + at.y, body.z)
      : move.anchor === 'floor' ? hipsTo.set(0, at.y, 0).applyAxisAngle(UP, smooth.yaw).add(body)
      // 'path': her hips ride the controller's own arc, not the stickman's pose, which wobbles over obstacles
      : move.anchor === 'path' ? hipsTo.set(body.x, body.y + 0.53 * height, body.z) : hipsTo.copy(J.pelvis)));
    if (move.kind === 'crash') square();   // the recoil clip turns her about: off a wall she stays facing it
    if (move.anchor === 'path' && move.kind !== 'hurdle' && lip != null) clear(move, lip, dt);   // a stride needs no lifting
    if (move.anchor === 'hands') {   // slide the whole body so her hands are where the real grip is
      hands.addVectors(J.handL, J.handR);
      if (grip != null) hands.y = 2 * grip;   // the real edge: the stickman takes half a second to get its hands there
      hands.sub(rig.byName.LeftHand.getWorldPosition(hand)).sub(rig.byName.RightHand.getWorldPosition(hand)).multiplyScalar(0.5);
      root.position.add(hands);
      root.updateMatrixWorld(true);
    }
    if (watching) watch(move.time);
  }

  let swell = 0;
  const grip = new THREE.Vector3(), held = new THREE.Vector3(), hung = new THREE.Vector3(), hang = new THREE.Quaternion();
  const roped = new THREE.Quaternion(), level = new THREE.Quaternion();   // how far the rope has her tipped
  /** Flight, water and the rope: her clips mixed by how she is actually moving. */
  function carried(dt, move, { drift: v, swing }) {
    const c = rig.moves, flat = Math.hypot(v.x, v.z), J = man.joints;
    swell += dt;
    const at = (clip) => swell / clip.duration;
    let mix;
    if (move.kind === 'fly') {
      const fresh = key !== 'fly' ? 1e3 : 1;   // taking off, the weights start where the velocity already is
      towards('rise', THREE.MathUtils.smoothstep(v.y, 1, 8), 5 * fresh, dt);
      towards('soar', THREE.MathUtils.smoothstep(flat, 6, 15), 4 * fresh, dt);
      towards('sink', THREE.MathUtils.smoothstep(-v.y, 1, 8), 4 * fresh, dt);
      const up = smooth.rise, level = (1 - up) * smooth.soar, down = (1 - up) * (1 - smooth.soar) * smooth.sink;
      mix = [[c.Vuelo_A, 0.42 + 0.05 * Math.sin(swell * 2.2), up], [c.Vuelo_Moneda, at(c.Vuelo_Moneda), level],
        [c.Vuelo_B, at(c.Vuelo_B), down], [c.ual_Jump_Loop, at(c.ual_Jump_Loop), Math.max(0, 1 - up - level - down)]];
    } else if (move.kind === 'swim') {
      towards('swim', THREE.MathUtils.smoothstep(flat, 0.2, 1.5), 4, dt);
      // the clip's strokes are slow (4.5 s): they quicken with her, or she glides along holding one pose
      lap += dt * (1 + 0.6 * flat);
      mix = [[c.Swim_Forward, lap / c.Swim_Forward.duration, smooth.swim], [c.Swim_Idle, 1.6 * at(c.Swim_Idle), 1 - smooth.swim]];
    } else {   // her legs follow the arc, a moment behind: at the bottom of a fast swing the raw speed flips in two frames
      towards('stroke', THREE.MathUtils.clamp(v.y / 7, -1, 1), 6, dt);
      mix = [[c.Grab_Bar_and_Swing_Forward, 0.45 + 0.18 * smooth.stroke, 1]];
    }
    reset();
    let sum = 0;
    for (const [clip, u, w] of mix) if (w > 0.001) sum = add(clip, u, w, sum);
    wear(() => hipsTo.copy(J.pelvis));
    if (move.kind !== 'swing' || !swing) return;
    // her hands go to the stickman's grip and the body hangs along the rope
    grip.addVectors(J.handL, J.handR).multiplyScalar(0.5);
    // (read both hands before moving her: reading a bone's world position applies whatever the root holds by then)
    held.copy(rig.byName.LeftHand.getWorldPosition(hand)).add(rig.byName.RightHand.getWorldPosition(spot)).multiplyScalar(0.5);
    root.position.add(grip).sub(held);
    root.updateMatrixWorld(true);
    hung.subVectors(rig.byName.Hips.getWorldPosition(spot), grip).normalize();
    hang.setFromUnitVectors(hung, spot.subVectors(grip, swing).normalize());
    roped.slerp(hang, 1 - Math.exp(-14 * dt));
    root.quaternion.copy(roped);
    root.position.sub(grip).applyQuaternion(roped).add(grip);
    root.updateMatrixWorld(true);
  }

  const snag = { t: 1, amp: 0, on: false, vy: 0, time: 0.09 };
  /** Catching a ledge or hitting water out of the air, her weight carries on down a moment before it is stopped. */
  function jolt(dt, hanging, swimming, vy) {
    const on = hanging || swimming;
    if (on && !snag.on) {
      snag.t = 0;
      snag.amp = hanging ? THREE.MathUtils.clamp(-snag.vy * 0.03, 0.05, 0.2) : THREE.MathUtils.clamp((-snag.vy - 4) * 0.06, 0, 0.6);
      snag.time = hanging ? 0.09 : 0.22;
    }
    snag.on = on;
    if (!on) { snag.vy = vy; return; }
    snag.t += dt;
    root.position.y -= snag.amp * (snag.t / snag.time) * Math.exp(1 - snag.t / snag.time);
    if (hanging) {   // hanging is work: she breathes and shifts her weight under her hands (they are held after this)
      root.position.y += 0.022 * Math.sin(snag.t * 2.6);
      const side = 0.03 * Math.sin(snag.t * 1.3);
      root.position.x += Math.cos(smooth.yaw) * side; root.position.z -= Math.sin(smooth.yaw) * side;
    }
    if (swimming) root.position.y += 0.05 * Math.sin(snag.t * 2.4);   // the water lifts and drops her
    root.updateMatrixWorld(true);
  }

  const flank = new THREE.Vector3(), grope = new THREE.Quaternion();
  let sliding = 0;
  /** F22, sliding down a wall: she judders, her feet scrabble for a hold and she looks down past her shoulder. */
  function scrape(dt, on) {
    if (!on) { sliding = 0; return; }
    sliding += dt;
    root.position.y += 0.008 * Math.sin(sliding * 31);
    root.updateMatrixWorld(true);
    flank.set(Math.cos(smooth.yaw), 0, -Math.sin(smooth.yaw));
    const w = THREE.MathUtils.smoothstep(sliding, 0.05, 0.35);
    for (const [leg, phase] of [['Left', 0], ['Right', Math.PI]]) twist(`${leg}UpLeg`, grope.setFromAxisAngle(flank, -0.2 * Math.max(Math.sin(sliding * 7 + phase), 0)), w);
    twist('Neck', grope.setFromAxisAngle(UP, 0.45), w);
    twist('Head', grope.setFromAxisAngle(flank, 0.4), w);
  }

  let aloft = 0;
  /** F23: nothing in the air holds still: arms and legs work against it, harder the faster she goes. */
  function flail(dt, kind, vy) {
    if (kind !== 'fall' && kind !== 'dive' && kind !== 'launch' && kind !== 'drop') { aloft = 0; return; }
    aloft += dt;
    const rush = THREE.MathUtils.smoothstep(Math.abs(vy), 4, 18), w = THREE.MathUtils.smoothstep(aloft, 0.12, 0.55);
    const rate = 3 + 5 * rush, size = 0.16 + 0.22 * rush;
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    flank.set(Math.cos(smooth.yaw), 0, -Math.sin(smooth.yaw));
    for (const [limb, phase, out] of [['Left', 0, 1], ['Right', 2.3, -1]]) {
      const t = aloft * rate + phase;
      twist(`${limb}Arm`, grope.setFromAxisAngle(ahead, out * size * Math.sin(t)), w);
      twist(`${limb}ForeArm`, grope.setFromAxisAngle(flank, -size * Math.max(Math.sin(t + 1.2), 0)), w);
      twist(`${limb}UpLeg`, grope.setFromAxisAngle(flank, size * 0.8 * Math.sin(t * 0.8 + Math.PI)), w);
      twist(`${limb}Leg`, grope.setFromAxisAngle(flank, size * Math.max(Math.sin(t * 0.8 + 2), 0)), w);
    }
  }

  let hangs = 0, peek = 0, peekDown = 0;
  /** F22: hanging a while she looks over one shoulder, then the other, then at the drop; at the end of the ledge, that way. */
  function survey(dt, on, end) {
    hangs = on ? hangs + dt : 0;
    const t = hangs % 9, during = (a, b) => t > a && t < b;
    const turned = !on ? 0 : end ? end * 0.8 : during(1.6, 3) ? 0.75 : during(4.4, 5.8) ? -0.75 : 0;
    peek += (turned - peek) * (1 - Math.exp(-5 * dt));
    peekDown += ((on && !end && during(6.8, 8.2) ? 0.5 : 0) - peekDown) * (1 - Math.exp(-5 * dt));
    if (Math.abs(peek) + peekDown < 0.02) return;
    flank.set(Math.cos(smooth.yaw + peek), 0, -Math.sin(smooth.yaw + peek));
    for (const [bone, part] of [['Neck', 0.45], ['Head', 0.55]]) {
      twist(bone, grope.setFromAxisAngle(UP, peek * part), 1);
      twist(bone, grope.setFromAxisAngle(flank, peekDown * part), 1);
    }
  }

  let brink = 0, wobble = 0;
  /** F21: standing with her toes at a drop she minds it: arms out for balance, weight back, eyes down. */
  function teeter(dt, { ground, body, speed }, free) {
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    const drop = free && speed < 0.4 && ground(body.x + ahead.x * 0.45, body.z + ahead.z * 0.45) < body.y - 1.4;
    brink += ((drop ? 1 : 0) - brink) * (1 - Math.exp(-4 * dt));
    if (brink < 0.02) return;
    wobble += dt;
    flank.set(Math.cos(smooth.yaw), 0, -Math.sin(smooth.yaw));
    const sway = Math.sin(wobble * 3.1) * 0.12;
    twist('Spine', grope.setFromAxisAngle(flank, -0.14), brink);
    twist('Spine2', grope.setFromAxisAngle(ahead, sway * 0.5), brink);
    for (const [limb, out] of [['Left', 1], ['Right', -1]]) {
      twist(`${limb}Arm`, grope.setFromAxisAngle(ahead, out * (0.75 + out * sway)), brink);
      twist(`${limb}ForeArm`, grope.setFromAxisAngle(ahead, out * 0.2), brink);
    }
    twist('Head', grope.setFromAxisAngle(flank, 0.4), brink);
  }

  /** Hanging still: each hand exactly on the ledge it holds (the clip alone leaves them a few centimetres off). */
  function hold(grip, w, free = null, end = 0) {
    const J = man.joints, where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    for (const [side, s] of [['Left', 'L'], ['Right', 'R']]) {
      if (side === free) continue;
      const upper = `${side}Arm`, lower = `${side}ForeArm`, tip = `${side}Hand`;
      aimed.wrist.copy(J[`hand${s}`]);
      if (grip != null) aimed.wrist.y = grip;
      if (end === (side === 'Right' ? -1 : 1)) {   // nothing further along: that hand pats past the corner of the ledge
        const reachOut = 0.09 + 0.07 * Math.sin(snag.t * 9);
        aimed.wrist.x += end * Math.cos(smooth.yaw) * reachOut; aimed.wrist.z -= end * Math.sin(smooth.yaw) * reachOut;
        aimed.wrist.y += 0.04 * Math.max(Math.sin(snag.t * 9), 0);
      }
      if (w < 1) aimed.wrist.lerpVectors(where(tip), aimed.wrist, w);   // reaching for it, not jumping to it
      aimed.elbow.copy(where(lower));
      reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
      for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), 1);
    }
  }

  const planted = { Left: new THREE.Vector3(), Right: new THREE.Vector3(), has: false };
  const leftward = new THREE.Vector3(), sideways = new THREE.Quaternion(), onTop = new THREE.Vector3();
  /** Brings one hand to `target` as far as `w` says; a target well out of the arm's reach is let go. */
  function press(side, target, w) {
    const upper = `${side}Arm`, lower = `${side}ForeArm`, tip = `${side}Hand`;
    const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    const shoulder = where(upper), elbow = where(lower), at = where(tip);
    const long = shoulder.distanceTo(elbow) + elbow.distanceTo(at);
    const k = w * (1 - THREE.MathUtils.smoothstep(shoulder.distanceTo(target), long * 1.15, long * 1.7));
    if (k < 0.02) return;
    aimed.wrist.copy(at).lerp(target, k);
    aimed.elbow.copy(elbow).addScaledVector(ahead, -0.25);
    reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
    for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), 1);
  }
  /** Her hands carry her over things: pulling up they stay on the edge and push; over a waist-high obstacle one plants
   * on top and the body swings out sideways over it (a side vault, the only way the arm gets down there). */
  function support(move, { edge, lip, contact: wallAt }) {
    const J = man.joints, kind = move?.kind ?? '';
    if (/^(ledge|shimmy)/.test(kind)) { planted.Left.copy(J.handL); planted.Right.copy(J.handR); planted.has = true; return; }
    if (kind === 'wallUp') {
      // once a hand gets to the edge it stays there and the body goes on up past it
      for (const [side, s] of [['Left', 'L'], ['Right', 'R']]) {
        const hand = J[`hand${s}`];
        planted[side].copy(hand);
        if (lip == null || hand.y < lip - 0.15) continue;
        planted.has = true;
        planted[side].y = Math.min(hand.y, lip + 0.04);
        ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
        press(side, planted[side], THREE.MathUtils.smoothstep(hand.y - lip, -0.15, 0.05));
      }
      return;
    }
    if (kind === 'scramble') {   // running up: her hands reach for the wall above, one and then the other
      if (!wallAt) return;
      ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
      // leaning back from the wall puts her feet on it
      const back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(ahead.z, 0, -ahead.x), -0.35 * Math.sin(Math.min(move.p * 1.2, 1) * Math.PI));
      const pivot = rig.byName.Hips.getWorldPosition(new THREE.Vector3());
      root.quaternion.premultiply(back);
      root.position.sub(pivot).applyQuaternion(back).add(pivot);
      root.updateMatrixWorld(true);
      const chest = rig.byName.Spine2.getWorldPosition(new THREE.Vector3());
      const far = (wallAt.point.x - chest.x) * ahead.x + (wallAt.point.z - chest.z) * ahead.z - 0.03;
      for (const [side, phase, out] of [['Left', 0, 1], ['Right', Math.PI, -1]]) {
        const up = Math.sin(move.p * Math.PI * 2 + phase);
        planted[side].copy(chest).addScaledVector(ahead, far);
        planted[side].x += ahead.z * 0.22 * out; planted[side].z -= ahead.x * 0.22 * out; planted[side].y += 0.3 + 0.25 * up;
        press(side, planted[side], THREE.MathUtils.smoothstep(move.p, 0, 0.2));
      }
      return;
    }
    if (kind === 'mantle') {
      if (!planted.has || lip == null) return;
      ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
      const w = 1 - THREE.MathUtils.smoothstep(move.p, 0.35, 0.65);
      for (const side of ['Left', 'Right']) press(side, planted[side].setY(lip + 0.04), w);
      return;
    }
    planted.has = false;
    if (kind !== 'vault' || !edge) return;
    const w = THREE.MathUtils.smoothstep(move.p, 0.05, 0.28) * (1 - THREE.MathUtils.smoothstep(move.p, 0.55, 0.82));
    if (w < 0.02) return;
    const side = move.mirror !== entering.flip ? 'Right' : 'Left', s = side === 'Left' ? 1 : -1;
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    leftward.crossVectors(UP, ahead);
    const hips = rig.byName.Hips.getWorldPosition(new THREE.Vector3());
    sideways.setFromAxisAngle(ahead, -s * 1.05 * w);
    root.quaternion.premultiply(sideways);
    root.position.sub(hips).applyQuaternion(sideways).add(hips);
    root.updateMatrixWorld(true);
    // down until the arm gets to the top, but never her hips into it
    const spare = rig.byName[`${side}Arm`].getWorldPosition(spot).y - edge.top.y - 0.4;
    root.position.y -= THREE.MathUtils.clamp(Math.min(spare, rig.byName.Hips.getWorldPosition(hips).y - edge.top.y - 0.17), 0, 0.5) * w;
    root.updateMatrixWorld(true);
    onTop.copy(edge.wall).addScaledVector(edge.inward, 0.18).addScaledVector(leftward, s * 0.42).setY(edge.top.y + 0.04);
    press(side, onTop, w);
  }

  const wall = { point: new THREE.Vector3(), normal: new THREE.Vector3(), rise: null, keep: false };
  let touch = 0;
  const HAND_GAP = 0.06, FOOT_GAP = 0.07, BODY_GAP = 0.15;
  /** Nothing of hers goes into the wall she is against; braced or sliding, her palms lie flat on it. */
  function offWall(dt, contact) {
    if (contact) { wall.point.copy(contact.point); wall.normal.copy(contact.normal).setY(0).normalize(); wall.rise = contact.rise ?? null; wall.keep = !!contact.keep; }
    touch += ((contact ? 1 : 0) - touch) * (1 - Math.exp(-18 * dt));
    if (touch < 0.02) return;
    const n = wall.normal, where = (name) => rig.byName[name].getWorldPosition(new THREE.Vector3());
    const gap = (v) => v.clone().sub(wall.point).dot(n);
    // hanging from a ledge: the body moves out, the hands go back to where they were holding
    const held = wall.keep && { Left: where('LeftHand'), Right: where('RightHand') };
    const body = Math.min(...['Hips', 'Spine2', 'Head', 'LeftLeg', 'RightLeg'].map((b) => gap(where(b))));
    if (body < BODY_GAP) { root.position.addScaledVector(n, (BODY_GAP - body) * touch); root.updateMatrixWorld(true); }
    const chestAt = where('Spine2');
    for (const side of ['Left', 'Right']) {
      for (const [upper, lower, tip, least, grips] of [[`${side}Arm`, `${side}ForeArm`, `${side}Hand`, HAND_GAP, wall.rise != null], [`${side}UpLeg`, `${side}Leg`, `${side}Foot`, FOOT_GAP, false]]) {
        const from0 = where(upper), at = where(tip), out = from0.clone().sub(chestAt).setY(0);
        out.addScaledVector(n, -out.dot(n));   // sideways, along the wall
        if (held && upper.endsWith('Arm')) aimed.wrist.copy(held[side]);
        else if (grips) {
          aimed.wrist.copy(from0).addScaledVector(n, least - gap(from0)).addScaledVector(out, 0.35);
          aimed.wrist.y = from0.y + wall.rise;
        } else if (gap(at) < least) aimed.wrist.copy(at).addScaledVector(n, least - gap(at));
        else continue;
        // elbows and knees bend away from the wall
        aimed.elbow.copy(where(lower)).addScaledVector(n, 0.35).addScaledVector(out, 0.5);
        if (upper.endsWith('Arm')) aimed.elbow.y -= 0.25;
        reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
        for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), touch);
        if (upper.endsWith('Arm') && !held) {
          const hand = rig.byName[tip], finger = entryOf(hand).finger.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
          twist(tip, swung.setFromUnitVectors(finger, new THREE.Vector3(0, 1, 0).addScaledVector(n, 0.05).normalize()), touch);
        }
      }
    }
  }

  const feet = ['Left', 'Right'].map((side) => ({ side, down: false, spent: false, round: false, lift: 0, yaw: 0, lock: new THREE.Vector3(), off: new THREE.Vector3(), ahead: 0, step: 0, hip: new THREE.Vector3(), foot: new THREE.Vector3(), reach: 0 }));
  const PLANT = 0.04, LIFT_OFF = 0.07, DRAG = 0.4, SOFT = 0.985, SWING = 0.4;   // toe height, metres a pinned foot may lag, m/s
  let sunk = 0, guard = 0;
  const thud = { t: 1, amp: 0, air: 0, vy: 0 };
  /** Coming down she gives in the knees, more the faster she fell. Returns how much, now. */
  function absorb(dt, { onFloor, vy }) {
    if (!onFloor) { thud.air += dt; thud.vy = vy; return 0; }
    if (thud.air > 0.15 && thud.vy < -2.5) { thud.t = 0; thud.amp = Math.min(-thud.vy * 0.016, 0.17); }
    thud.air = 0;
    thud.t += dt;
    return thud.amp * (thud.t / 0.08) * Math.exp(1 - thud.t / 0.08);
  }
  /** Bone -> how much flesh is under it: none of these may end up below the floor. */
  const FLESH = { LeftToeBase: null, RightToeBase: null, LeftFoot: 0.06, RightFoot: 0.06, LeftLeg: 0.06, RightLeg: 0.06, Hips: 0.1,
    Spine2: 0.1, Head: 0.08, LeftHand: 0.02, RightHand: 0.02, LeftForeArm: 0.04, RightForeArm: 0.04 };
  /** Rolls, slides and clips made for flat ground must not sink into it: she is raised as much as the deepest part needs. */
  function aboveGround(dt, body, on) {
    let need = 0;
    if (on) {
      const lowest = Math.min(0, feet[0].step, feet[1].step);   // a step down is not sinking
      for (const name in FLESH) need = Math.max(need, body.y + lowest + (FLESH[name] ?? rig.floor * 0.8) - rig.byName[name].getWorldPosition(spot).y);
    }
    guard = need > guard ? need : guard + (need - guard) * (1 - Math.exp(-12 * dt));
    if (guard < 1e-3) return;
    root.position.y += guard;
    root.updateMatrixWorld(true);
  }
  /** On the ground a foot that touches down stays on that spot of the floor until the clip lifts it (or it is left too
   * far behind): her clips' strides never match the controller's speed exactly, and without this the soles skate.
   * Her hips sink as much as needed so the pinned leg never locks straight. Each foot also follows the real ground
   * under it (steps, slopes, edges) and `dip` bends her knees on landing. */
  function plant(dt, body, grounded, ground, dip, still) {
    let drop = 0;
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    for (const f of feet) {
      const toe = rig.byName[`${f.side}ToeBase`].getWorldPosition(new THREE.Vector3()), high = toe.y - body.y - rig.floor;
      const under = grounded ? ground(toe.x, toe.z) - body.y : 0;   // meshes and terrain: the ray only sees the first
      const step = Math.abs(under) < 0.45 ? THREE.MathUtils.clamp(under, -0.35, 0.35) : 0;
      f.step += (step - f.step) * (1 - Math.exp(-18 * dt));
      drop = Math.max(drop, -f.step);
      rig.byName[`${f.side}UpLeg`].getWorldPosition(f.hip);
      rig.byName[`${f.side}Foot`].getWorldPosition(f.foot);
      const knee = rig.byName[`${f.side}Leg`].getWorldPosition(new THREE.Vector3());
      f.reach = (f.hip.distanceTo(knee) + knee.distanceTo(f.foot)) * SOFT;
      // swinging: lifted, or travelling forwards under her (a shuffling sneak step barely leaves the floor)
      const along = spot.subVectors(toe, body).dot(ahead), swing = dt > 0 && (along - f.ahead) / dt > SWING;
      f.ahead = along;
      if (!grounded || high > LIFT_OFF || swing) f.down = f.spent = false;
      else if (!f.down && !f.spent && high < PLANT) { f.down = true; f.yaw = smooth.yaw; f.lock.copy(toe).add(f.off).setY(body.y + rig.floor); }
      // F34: she turned where she stands: the foot steps round to its place, one and then the other (they stayed crossed)
      const twisted = still && grounded && f.down ? Math.abs(wrap(smooth.yaw - f.yaw)) : 0;
      if (twisted > 1.1 || (twisted > 0.45 && !feet.some((o) => o.round))) { f.down = false; f.spent = f.round = true; }
      if (f.round && (f.off.length() < 0.015 || !grounded)) f.round = f.spent = false;
      if (f.down) {
        const rise = f.off.y + (f.lock.y - toe.y - f.off.y) * (1 - Math.exp(-30 * dt));
        f.off.subVectors(f.lock, toe).setY(rise);
        const goal = spot.copy(f.foot).add(f.off), flat = Math.hypot(goal.x - f.hip.x, goal.z - f.hip.z);
        if (Math.hypot(f.off.x, f.off.z) > DRAG || flat > f.reach * 0.93) { f.down = false; f.spent = true; }   // not again until it lifts
        else drop = Math.max(drop, f.hip.y - goal.y - Math.sqrt(f.reach * f.reach - flat * flat));
      }
      if (!f.down) f.off.multiplyScalar(Math.exp(-7 * dt));
      f.lift += ((f.round ? Math.min(Math.hypot(f.off.x, f.off.z) * 0.4, 0.07) : 0) - f.lift) * (1 - Math.exp(-14 * dt));
    }
    sunk += (Math.min(drop, 0.3) - sunk) * (1 - Math.exp(-(drop > sunk ? 25 : 8) * dt));
    root.position.y -= sunk + dip;
    root.updateMatrixWorld(true);
    for (const f of feet) {
      if (f.off.lengthSq() < 1e-6 && f.lift < 1e-3 && sunk + dip < 1e-3 && Math.abs(f.step) < 5e-3) continue;
      const upper = `${f.side}UpLeg`, lower = `${f.side}Leg`, tip = `${f.side}Foot`;
      const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3()), flat = rig.byName[tip].getWorldQuaternion(new THREE.Quaternion());
      const hip = where(upper);
      aimed.wrist.copy(f.foot).add(f.off).sub(hip);   // from where the foot was before the hips sank
      aimed.wrist.y += f.step + f.lift;
      if (aimed.wrist.length() > f.reach) aimed.wrist.setLength(f.reach);
      aimed.wrist.add(hip);
      aimed.elbow.copy(where(lower)).addScaledVector(ahead, 0.03);   // keeps the knee's own plane, only breaking a dead straight leg
      reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
      for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), 1);
      const foot = rig.byName[tip];   // the sole keeps the angle the clip gave it
      foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flat));
      foot.updateMatrixWorld(true);
    }
  }

  const LAUNCH = { ...GESTURES.steel_light_push, hands: 1, arm: 'Right' };
  const power = { w: 0, t: 0, skill: null, at: new THREE.Vector3(), turn: 0, side: 'Right', arm: { Left: 0, Right: 0 }, neck: 0, point: { Left: [0, 0], Right: [0, 0] } };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const WIND = 0.03, SNAP = 0.07, OUT = 0.2;   // seconds: the coin leaves at once, so the snap has to be there with it
  const handAt = new THREE.Vector3(), elbowAt = new THREE.Vector3(), way = new THREE.Vector3(), aside = new THREE.Vector3(), above = new THREE.Vector3();
  /** The coin, flicked like a card: the hand winds up, snaps out at the target and follows through, elbow always bent. */
  function flick(t, w, chest) {
    const { flicks } = power.skill, key = flicks[power.variant % flicks.length], side = power.side, out = side === 'Left' ? 1 : -1;
    const ease = (a, b) => THREE.MathUtils.smoothstep(t, a, b);
    const toSnap = ease(WIND, SNAP), toOut = ease(SNAP, OUT);
    // the elbow leads and the hand arrives after it: that is what makes it a whip and not a stick
    const mix = (i) => {
      const lead = i > 2 ? 0.035 : 0;
      return THREE.MathUtils.lerp(THREE.MathUtils.lerp(key.wind[i], key.snap[i], ease(WIND - lead, SNAP - lead)), key.out[i], ease(SNAP - lead, OUT - lead));
    };
    const coil = THREE.MathUtils.lerp(key.coil[0] * ease(0, WIND), key.coil[1], toSnap) * (1 - ease(OUT, 0.5));
    w *= 1 - ease(0.36, 0.55);
    for (const bone of ['Spine', 'Spine1', 'Spine2']) twist(bone, swung.setFromAxisAngle(UP, coil * -out / 3), w);
    const [upper, lower, tip] = [`${side}Arm`, `${side}ForeArm`, `${side}Hand`];
    const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    const shoulder = where(upper), length = shoulder.distanceTo(where(lower)) + where(lower).distanceTo(where(tip));
    const to = power.at.clone().sub(shoulder);
    const yaw = chest + out * THREE.MathUtils.clamp(out * wrap(Math.atan2(to.x, to.z) - chest), -0.6, 1.85);
    const pitch = THREE.MathUtils.clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -0.9, 1);
    way.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    aside.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(out);
    above.set(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
    const place = (v, i) => v.copy(shoulder).addScaledVector(way, mix(i) * length).addScaledVector(aside, mix(i + 1) * length).addScaledVector(above, mix(i + 2) * length);
    place(handAt, 0); place(elbowAt, 3);
    aimed.wrist.copy(handAt); aimed.elbow.copy(elbowAt);
    reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
    for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), w);
    // the forearm rolls from palm down to palm up, and the wrist stays cocked until the elbow is through, then whips
    const fore = where(tip).sub(where(lower)).normalize();
    twist(lower, swung.setFromAxisAngle(fore, out * THREE.MathUtils.lerp(0.9 * ease(0, WIND), -0.8, toSnap) * (1 - toOut * 0.6)), w);
    const whip = ease(WIND + 0.04, SNAP + 0.04);
    twist(tip, swung.setFromAxisAngle(above, out * THREE.MathUtils.lerp(-1.25 * ease(0, WIND), 0.75, whip) * (1 - toOut * 0.7)), w);
  }

  /** A power's gesture on the arms, over whatever the rest of her is doing, within what a body can do: the torso turns
   * at most 50 degrees (shared along the spine) and an arm never reaches across or behind her back. */
  const TUMBLING = new Set(['roll', 'airRoll', 'landRoll', 'kick', 'slam', 'crash', 'hardLand', 'death', 'upBack', 'upProne', 'revive']);
  const pushed = new THREE.Vector3(), accel = new THREE.Vector3();
  let braced = 0;
  function cast(dt, { gesture: g, body, launch, drift, onFloor }, kind) {
    let skill = g && GESTURES[SKILL_OF[g.kind]];   // no entry: neutral pose (the contract), not a crash
    const hanging = /^(ledge|shimmy)/.test(kind ?? '');
    if (hanging && g?.kind === 'skill') skill = LAUNCH;   // a whole-body power while hanging: one hand, the other holds on
    if (TUMBLING.has(kind)) skill = null;   // curled up or on the ground she cannot aim
    accel.subVectors(drift, pushed).divideScalar(Math.max(dt, 1e-4)); pushed.copy(drift);
    if (launch) skill = LAUNCH;   // one hand down at what throws her, instead of both fists forward
    const fresh = skill && (!power.on || g.t < power.t);
    // let go, swapped for another or thrown again: the arms cross over from where they were (settle), never jump
    if (power.on && !skill) { cut = true; power.w = 0; }
    else if (skill && power.w > 0.2 && (fresh || skill !== power.skill)) cut = true;
    if (skill) { power.skill = skill; power.t = g.t; power.at.copy(g.at); power.variant = Math.max(0, ['throw', 'throw2', 'throw3'].indexOf(g.clip)); }
    power.on = !!skill;
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    if (skill) power.w += (1 - power.w) * ease(power.skill.flicks ? 45 : 18);
    if (!skill) { power.turn = 0; power.arm.Left = power.arm.Right = 0; return; }
    const { clip, from, hit, hands, aim, flicks } = power.skill;
    const dx = power.at.x - body.x, dz = power.at.z - body.z;
    const off = Math.hypot(dx, dz) > 0.5 ? wrap(Math.atan2(dx, dz) - (pointed ?? smooth.yaw)) : 0;   // positive: to her left
    // a flick is one hand, chosen as it starts: the right one unless the target is well round to her left
    if (flicks && fresh) power.side = off > 1.2 ? 'Left' : 'Right';
    // (right behind her the side would flicker: keep the last one)
    if (!flicks && Math.abs(off) > 0.35 && Math.abs(off) < 2.7) power.side = off > 0 ? 'Left' : 'Right'; else if (!flicks && Math.abs(off) <= 0.35 && hands === 1) power.side = 'Right';
    const round = Math.abs(off) > 2.7 ? (power.side === 'Left' ? 1 : -1) * Math.abs(off) : off;
    const casting = (side) => hanging ? side === power.side
      : power.skill.arm ? side === power.skill.arm : !aim || side === power.side || (hands === 2 && Math.abs(off) < 1);
    for (const side of ['Left', 'Right']) power.arm[side] += ((casting(side) ? 1 : 0) - power.arm[side]) * ease(10);
    const { tracks, duration } = clip ? rig.moves[clip] : { tracks: [], duration: 0 };
    const u = from + (hit - from) * Math.min(power.t / 0.22, 1);
    for (const track of tracks) {
      const part = !track.position && /^(Left|Right)(Shoulder|Arm|ForeArm|Hand)/.exec(track.entry.bone.name);
      if (part) track.entry.bone.quaternion.slerp(sample.fromArray(track.interpolant.evaluate(u * duration)), power.w * power.arm[part[1]]);
    }
    root.updateMatrixWorld(true);
    power.turn += (THREE.MathUtils.clamp(round, -0.87, 0.87) - power.turn) * ease(9);
    for (const bone of ['Spine', 'Spine1', 'Spine2']) twist(bone, swung.setFromAxisAngle(UP, power.turn / 3), power.w);
    // against something heavy the force goes into her: she leans into it with her whole back
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    braced += ((onFloor && g?.kind !== 'drink' ? THREE.MathUtils.clamp(-accel.dot(ahead) * 0.016, -0.35, 0.35) : 0) - braced) * ease(8);
    flank.set(Math.cos(smooth.yaw), 0, -Math.sin(smooth.yaw));
    for (const bone of ['Spine', 'Spine1']) twist(bone, swung.setFromAxisAngle(flank, braced / 2), power.w);
    power.neck += (THREE.MathUtils.clamp(round - power.turn, -0.7, 0.7) - power.neck) * ease(12);
    twist('Neck', swung.setFromAxisAngle(UP, power.neck), power.w);
    if (flicks) return flick(power.t, power.w, smooth.yaw + power.turn);
    if (!aim) return;
    for (const [side, out] of [['Left', 1], ['Right', -1]]) {
      const shoulder = rig.byName[`${side}Arm`].getWorldPosition(new THREE.Vector3());
      const now = rig.byName[`${side}Hand`].getWorldPosition(new THREE.Vector3()).sub(shoulder).normalize();
      const want = power.at.clone().sub(shoulder), chest = smooth.yaw + power.turn;
      // from 35 degrees across the chest to 105 out to its own side
      const point = power.point[side], k = power.arm[side] < 0.2 ? 1 : ease(14);   // not raised yet: no sweep
      point[0] += (THREE.MathUtils.clamp(out * wrap(Math.atan2(want.x, want.z) - chest), -0.6, 1.85) - point[0]) * k;
      point[1] += (THREE.MathUtils.clamp(Math.atan2(want.y, Math.hypot(want.x, want.z)), -1.25, 1.4) - point[1]) * k;
      const yaw = chest + out * point[0], pitch = point[1];
      want.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      twist(`${side}Arm`, swung.setFromUnitVectors(now, want), power.w * power.arm[side]);
    }
  }

  /** Trunk and arms after the powers: what is left of the pose they were in fades out. */
  function settle(dt) {
    if (cut) left = 1;
    left *= Math.exp(-9 * dt);
    for (const e of rig.list) {
      if (!/^(Spine\d?|Neck|(Left|Right)(Shoulder|Arm|ForeArm|Hand))$/.test(e.bone.name)) continue;
      if (cut && e.last) {
        (e.was ??= new THREE.Quaternion()).copy(e.last).multiply(sample.copy(e.bone.quaternion).invert());
        if (e.was.w < 0) e.was.set(-e.was.x, -e.was.y, -e.was.z, -e.was.w);
      }
      if (e.was && left > 0.01) e.bone.quaternion.premultiply(sample.identity().slerp(e.was, left));
      (e.last ??= new THREE.Quaternion()).copy(e.bone.quaternion);
    }
    cut = false;
    root.updateMatrixWorld(true);
  }

  /** `w` of a clip's frame on the bones `which` picks, over whatever the rest of her is doing. */
  function layer(name, u, w, which) {
    const { tracks, duration } = rig.moves[name];
    for (const track of tracks) if (!track.position && which.test(track.entry.bone.name)) track.entry.bone.quaternion.slerp(sample.fromArray(track.interpolant.evaluate(u * duration)), w);
    root.updateMatrixWorld(true);
  }

  /** A blow taken: her torso and head jolt with it while the rest carries on. A fall or a crash has its own. */
  function flinch({ hit, impact, dead }) {   // F24
    if (!hit || impact || dead != null) return;
    const [name, from, to] = MOVES.flinch.list[hit.n % MOVES.flinch.list.length];
    // hard in at once, eased out; a scratch (a blocked blow) barely moves her
    const w = THREE.MathUtils.smoothstep(hit.t, 0, 0.07) * (1 - THREE.MathUtils.smoothstep(hit.t, 0.25, 0.55)) * THREE.MathUtils.clamp(hit.amount / 12, 0.3, 1);
    // the clips hunch her over and to one side, which from the front or from her left would cancel the blow: only from
    // behind do they play whole, the rest give way to the push alone
    const frontal = hit.from ? 1 - Math.max(0, hit.from.x * Math.sin(smooth.yaw) + hit.from.z * Math.cos(smooth.yaw)) : 0;
    layer(name, THREE.MathUtils.lerp(from, to, Math.min(hit.t / 0.55, 1)), w * (1 - 0.8 * frontal), /^(Spine|Neck|Head)/);
    // and it goes the way the blow goes: backwards from the front, aside from the side, forwards from behind
    if (hit.from) side.crossVectors(UP, hit.from).normalize(); else side.set(-Math.cos(smooth.yaw), 0, Math.sin(smooth.yaw));
    for (const [bone, part] of [['Spine', 0.14], ['Spine1', 0.14], ['Spine2', 0.1], ['Head', 0.2]]) twist(bone, swung.setFromAxisAngle(side, part), w);
  }

  /** A blow on the move: the same clip from the waist up, her legs keep going. */
  function jab(move, { gesture: g }) {
    const own = timed(g);
    if (!own || g.kind === 'skill' || move?.kind === own[0]) return;
    const p = g.t / g.dur;
    layer(own[1], own[2], THREE.MathUtils.smoothstep(p, 0, 0.15) * (1 - THREE.MathUtils.smoothstep(p, 0.75, 1)), /^(Spine|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand))/);
  }

  // The hand-made blows, as in `flicks`: hand then elbow from the shoulder (forward, out to its side, up) in arm
  // lengths, wound up, landing and following through. `turn` and `lean`: what the torso does winding up and landing.
  const CHIN = [0.3, -0.12, 0.05, 0.08, 0.18, -0.5];
  const BLOWS = {
    2: { side: 'Left', turn: [0.55, -0.65], lean: [0.05, 0.1],   // hook: elbow level with the shoulder, the fist sweeps across
      wind: [0.15, 0.55, -0.05, -0.15, 0.5, -0.2], hit: [0.62, -0.18, 0.05, 0.3, 0.48, 0.03], out: [0.25, -0.55, 0, 0.4, 0.15, 0] },
    3: { side: 'Right', turn: [0.6, -0.55], lean: [0.38, 0],   // uppercut: crouches over the fist and drives it up
      wind: [0.15, 0.2, -0.72, -0.22, 0.28, -0.5], hit: [0.76, -0.14, 0.12, 0.42, 0.08, -0.38], out: [0.58, -0.18, 0.68, 0.48, 0.1, 0.08] },
  };
  function blow({ gesture: g }) {
    const key = g?.kind === 'strike' && BLOWS[g.n];
    if (!key) return;
    const p = g.t / g.dur, ease = (a, b, t = p) => THREE.MathUtils.smoothstep(t, a, b), out = key.side === 'Left' ? 1 : -1;
    const w = ease(0, 0.12) * (1 - ease(0.8, 1));
    // guard, wound up, landing (at 0.4, as melee deals it), follow through, guard; `t` lets the elbow lead the hand
    const at = (from, wind, hit, follow, t) => {
      const l = THREE.MathUtils.lerp;
      return l(l(l(l(from, wind, ease(0, 0.22, t)), hit, ease(0.24, 0.4, t)), follow, ease(0.4, 0.55, t)), from, ease(0.68, 1, t));
    };
    const turned = out * at(0, key.turn[0], key.turn[1], key.turn[1], p), leant = at(0, key.lean[0], key.lean[1], key.lean[1], p);
    ahead.set(Math.sin(smooth.yaw), 0, Math.cos(smooth.yaw));
    const left = new THREE.Vector3(ahead.z, 0, -ahead.x);
    for (const bone of ['Spine', 'Spine1', 'Spine2']) {
      twist(bone, swung.setFromAxisAngle(UP, turned / 3), w);
      twist(bone, swung.setFromAxisAngle(left, leant / 3), w);
    }
    const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    const [upper, lower, tip] = [`${key.side}Arm`, `${key.side}ForeArm`, `${key.side}Hand`];
    const shoulder = where(upper), length = shoulder.distanceTo(where(lower)) + where(lower).distanceTo(where(tip));
    const mix = (i) => at(CHIN[i], key.wind[i], key.hit[i], key.out[i], i > 2 ? p + 0.05 : p) * length;
    for (const [v, i] of [[aimed.wrist, 0], [aimed.elbow, 3]]) {
      v.copy(shoulder).addScaledVector(ahead, mix(i)).addScaledVector(left, out * mix(i + 1)).y += mix(i + 2);
    }
    reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
    for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), w);
  }

  // F32: her guard, its blows and parries, an upper-body layer over her own clips (the legs and her spine keep walking,
  // turning and aiming on hers): the spine takes only the guard's turns on top (stickman guardLayer: blade, rounding, the
  // chin tucked), the shoulders follow his, and the arms reach for his fists measured in his chest's frame, put in hers
  const GUARD_BONES = /^(Left|Right)(Shoulder|Arm|ForeArm|Hand)$/, followed = new Map();
  function keepGuard(on) {
    if (!on) return;
    for (const e of rig.list) if (GUARD_BONES.test(e.bone.name)) (followed.get(e) ?? followed.set(e, new THREE.Quaternion()).get(e)).copy(e.bone.quaternion);
  }
  // her arms are not the stickman's length for her height: the same directions put her fists over her head, so each arm
  // reaches (two-bone IK) for where his fist is from his head, from her own head; the elbow goes where his goes from his shoulder
  const GUARD_HEAD = 0.07;   // (m: her Head bone sits at the base of the skull, his head joint is its middle)
  const guardAt = { elbowL: new THREE.Vector3(), handL: new THREE.Vector3(), elbowR: new THREE.Vector3(), handR: new THREE.Vector3() };
  const herHead = new THREE.Vector3(), herShoulder = new THREE.Vector3(), boneTo = new THREE.Vector3();
  const hisChest = new THREE.Quaternion(), herChest = new THREE.Quaternion(), hisToHer = new THREE.Quaternion(), turnBy = new THREE.Quaternion(), unturn = new THREE.Quaternion(), headTurn = new THREE.Quaternion();
  const bonePos = (n, v = new THREE.Vector3()) => rig.byName[n].getWorldPosition(v);
  /** Turns `bone` in world space by `local` (a turn in the upright frame) carried into her chest frame, as much as `w`. */
  const layered = (bone, local, w) => twist(bone, turnBy.copy(herChest).multiply(local).multiply(unturn.copy(herChest).invert()), w);
  function guardUp({ guard: w = 0 }) {
    if (w < 1e-3) return;
    const J = man.joints, G = man.guardLayer;
    root.updateMatrixWorld(true);
    frame(herChest, bonePos('Hips'), bonePos('Neck'), bonePos('LeftArm'), bonePos('RightArm'));
    if (G?.w > 1e-3) {   // the guard's turns on top of hers: the head's own, then half the trunk's on each spine bone
      const k = Math.min(G.w * 2.5, 1);
      layered('Head', headTurn.copy(G.trunk).invert().multiply(G.head), k);   // (first: the spine then carries it)
      layered('Spine1', G.trunk, 0.5 * k); layered('Spine2', G.trunk, 0.5 * k);
      root.updateMatrixWorld(true);
      frame(herChest, bonePos('Hips'), bonePos('Neck'), bonePos('LeftArm'), bonePos('RightArm'));
    }
    for (const [e, q] of followed) e.bone.quaternion.slerp(q, w);
    root.updateMatrixWorld(true);
    frame(hisChest, J.pelvis, J.neck, J.shoulderL, J.shoulderR);
    hisToHer.copy(herChest).multiply(hisChest.invert());   // his chest's frame to hers
    rig.byName.Head.getWorldPosition(herHead).add(boneTo.set(0, GUARD_HEAD, 0).applyQuaternion(herChest));   // (up her chest)
    for (const s of ['L', 'R']) {
      const side = s === 'L' ? 'Left' : 'Right';
      rig.byName[`${side}Arm`].getWorldPosition(herShoulder);
      guardAt[`hand${s}`].subVectors(J[`hand${s}`], J.head).applyQuaternion(hisToHer).add(herHead);
      guardAt[`elbow${s}`].subVectors(J[`elbow${s}`], J[`shoulder${s}`]).applyQuaternion(hisToHer).add(herShoulder);
      reach([`${side}Arm`, `${side}ForeArm`, `${side}Hand`, `elbow${s}`, `hand${s}`], guardAt);
      for (const [bone, child] of [[`${side}Arm`, `${side}ForeArm`], [`${side}ForeArm`, `${side}Hand`]]) {
        rig.byName[bone].getWorldPosition(herShoulder);
        twist(bone, swung.setFromUnitVectors(rig.byName[child].getWorldPosition(boneTo).sub(herShoulder).normalize(), bent[bone]), w);
      }
    }
  }

  /** What each hand is doing: casting, holding on, running or hanging loose. */
  function handsFor(dt, move, { speed, gesture, guard: guarding = 0 }) {
    const idle = move?.anchor === 'hands' ? HAND.grip : speed > 3.5 && move?.kind === 'ground' ? HAND.run : HAND.rest;
    const pose = (side) => {
      if (gesture?.kind === 'strike' || guarding > 0.4) return HAND.fist;
      if (gesture?.kind === 'skill') return performer.shape(side) ?? idle;
      if (!power.on || !power.skill || power.arm[side] < 0.4) return idle;
      const { flicks, hands } = power.skill, t = power.t;
      if (flicks) return side !== power.side || t > OUT + 0.08 ? idle : t < SNAP + 0.03 ? HAND.pinch : HAND.flung;
      if (power.skill.vial) return HAND.pinch;
      return hands === 2 ? HAND.push : t < 0.18 ? HAND.reach : HAND.claw;
    };
    fingers.update(dt, pose('Left'), pose('Right'), power.on && power.skill?.flicks ? 38 : 14);
  }

  /** While she aims a power her hips are never more than 50 degrees off the target (the spine does the rest): with it
   * behind her she faces it and walks backwards, instead of turning her head and twisting her arms. Null: not aiming.
   * F31: locked on an enemy (`lock`, the flat way to him) she aims at him the same way, running, jumping or burning a
   * metal, unless a power aims elsewhere; not hanging, swimming, on the rope, sliding or tumbling. */
  const AIMS = new Set(['throw', 'push', 'pull', 'skill']);
  function aimYaw({ gesture: g, body, speed, drift, ledge, lock, swim, swing, sliding, wallSlide }) {
    const dx = g ? g.at.x - body.x : 0, dz = g ? g.at.z - body.z : 0;
    const powered = g && AIMS.has(g.kind) && !SKILLS[g.clip]?.charges && Math.hypot(dx, dz) >= 1.5;
    if (ledge || TUMBLING.has(struck) || (!powered && (!lock || swim || swing || sliding || wallSlide))) { backing = false; return null; }
    const aim = powered ? Math.atan2(dx, dz) : Math.atan2(lock.x, lock.z), going = speed > 0.5 ? Math.atan2(drift.x, drift.z) : heading;
    backing = Math.abs(wrap(aim - going)) > (backing ? 1.4 : 2);   // (two limits: right at the side it would flicker)
    return aim - THREE.MathUtils.clamp(wrap(aim - (backing ? going + Math.PI : going)), -0.87, 0.87);
  }

  /** Lays her own clips over the pose that follows the stickman (already worn), blending from what was shown before. */
  let struck = null;   // the move of the last frame
  function own(dt, state) {
    const J = man.joints, { body } = state;
    // grabbing a ledge puts her somewhere else in one frame: the pose being blended from must not move along with it
    const moved = lastY - body.y;
    lastY = body.y;
    if (state.ledge && !grabbed) { fromHips.y += moved; shownHips.y += moved; }
    grabbed = state.ledge;
    side.subVectors(J.hipR, J.hipL).setY(0);
    if (side.lengthSq() > 1e-6) { ahead.crossVectors(UP, side); heading = Math.atan2(ahead.x, ahead.z); }
    // the stickman can face the other way from one frame to the next; a body takes a moment to come round
    if (state.onFloor) backed = false;
    // on the rope she faces where she hooked on, all the way through (the stickman turns about as it swings)
    if (state.swing && toAnchor == null) toAnchor = Math.atan2(state.swing.x - body.x, state.swing.z - body.z);
    if (!state.swing) toAnchor = null;
    // she faces who she hits only while the blow has her whole body: running, she goes past the point and would turn back
    const foe = !struck || timed(state.gesture)?.[0] !== struck ? null
      : !SKILLS[struck]?.charges ? Math.atan2(state.gesture.at.x - body.x, state.gesture.at.z - body.z)
      : state.speed > 3 ? Math.atan2(state.drift.x, state.drift.z) : null;   // a charge faces where it is going
    pointed = aimYaw(state);
    const fast = pointed == null ? TURN : AIM_TURN;
    // knocked, hit or dead she keeps facing what did it: the stickman's ragdoll spins, and a shove turned her round
    if (!backed && !state.impact && state.dead == null && !(state.hit && state.hit.t < 0.4)) smooth.yaw += THREE.MathUtils.clamp(wrap((toAnchor ?? foe ?? pointed ?? heading) - smooth.yaw), -fast * dt, fast * dt);
    const move = director.pick(dt, { ...state, faceDown: lie.faceDown });
    struck = move?.kind;
    // against a wall (sliding down it, or flipping off it) she faces the wall, whatever the stickman does
    if (state.wall && (move?.kind === 'wallSlide' || move?.kind === 'kick')) smooth.yaw = Math.atan2(-state.wall.x, -state.wall.z);
    if (move?.kind === 'slip' && state.contact) { smooth.yaw = Math.atan2(-state.contact.normal.x, -state.contact.normal.z); backed = true; }
    // a backflip off a wall lands facing it: no twirl in mid-air to follow the stickman around
    if (move?.kind === 'kick') backed = true;
    // over an obstacle she faces the way she is going, straight
    if (state.heading && ['vault', 'hurdle', 'mantle', 'wallUp', 'scramble'].includes(move?.kind)) smooth.yaw = Math.atan2(state.heading.x, state.heading.z);
    if (move?.kind === 'ground') ground(dt, state);
    else if (move?.kind === 'fly' || move?.kind === 'swim' || move?.kind === 'swing') carried(dt, move, state);
    else if (move) action(move, state, dt);
    lying(state);   // read off the pose just applied: for next frame's choice of get-up
    if (move?.kind !== 'swing' && roped.angleTo(level) > 0.01) {   // letting go, she comes upright instead of snapping
      roped.slerp(level, 1 - Math.exp(-9 * dt));
      const pivot = rig.byName.Hips.getWorldPosition(new THREE.Vector3());
      root.quaternion.premultiply(roped);
      root.position.sub(pivot).applyQuaternion(roped).add(pivot);
      root.updateMatrixWorld(true);
    }
    const next = move?.key ?? 'follow';
    if (next !== key) {
      for (const e of rig.list) e.fromQ.copy(e.shownQ);
      fromHips.copy(shownHips);
      stale = true;
      fadeRate = next.startsWith('land') || next.startsWith('roll') || next.startsWith('slide') ? 16 : 11;
      // coming back she is somewhere else already: no fading from the corpse (face down to on her back goes through upright)
      fade = next.startsWith('revive') ? 0 : 1; key = next;
    }
    fade *= Math.exp(-fadeRate * dt);
    const hips = rig.byName.Hips;
    hips.getWorldPosition(spot).sub(body);
    if (fade > 0.01) {
      // the gap to the old pose is taken once and shrunk: slerping towards the old pose itself flipped sides
      // half way round a roll, throwing the whole body
      for (const e of rig.list) {
        if (stale) {
          (e.gap ??= new THREE.Quaternion()).copy(e.fromQ).multiply(sample.copy(e.bone.quaternion).invert());
          if (e.gap.w < 0) e.gap.set(-e.gap.x, -e.gap.y, -e.gap.z, -e.gap.w);
        }
        e.bone.quaternion.premultiply(sample.identity().slerp(e.gap, fade));
      }
      stale = false;
      spot.lerp(fromHips, fade);
      root.updateMatrixWorld(true);
      root.position.add(spot.clone().add(body).sub(hips.getWorldPosition(hipsTo)));
      root.updateMatrixWorld(true);
    }
    offWall(dt, state.contact);
    const hanging = move?.kind === 'ledge' || move?.kind === 'ledgeFeet';
    jolt(dt, hanging, move?.kind === 'swim', state.vy);
    const gripped = THREE.MathUtils.smoothstep(snag.t, 0, 0.12);
    if (hanging) hold(state.grip, gripped, null, state.ledgeEnd);   // the hands stay put while the body gives
    shownHips.copy(spot);
    for (const e of rig.list) e.shownQ.copy(e.bone.quaternion);
    scrape(dt, move?.kind === 'wallSlide');   // after the snapshot: it must not pile up in the blend
    flail(dt, move?.kind, state.vy);
    survey(dt, hanging, state.ledgeEnd);
    teeter(dt, state, (move?.kind === 'ground' || move?.kind === 'wait') && state.onFloor && !state.gesture && !state.contact);
    gaze(dt, state, (move?.kind === 'ground' || move?.kind === 'breathe') && !state.contact && !state.gesture);
    jab(move, state);
    blow(state);
    guardUp(state);
    // its two arms would let go of a ledge or aim from inside a somersault
    const busyBody = /^(ledge|shimmy)/.test(move?.kind ?? '') || TUMBLING.has(move?.kind);
    performer.update(dt, busyBody ? null : state.gesture, state.body, smooth.yaw, move?.kind === state.gesture?.clip);
    flinch(state);
    cast(dt, state, move?.kind);   // after the blend snapshot: it fades by its own weight
    if (hanging && power.w > 0.01) hold(state.grip, gripped, power.side);   // turning the torso moved the holding hand
    settle(dt);
    handsFor(dt, move, state);
    support(move, state);   // before tuck: the legs are checked where the swing leaves them
    over = move?.anchor === 'path' ? 0.3 : over - dt;   // the trailing foot clears it just after landing
    if (over > 0) tuck(dt, state); else lifted.fill(0);
    lean(dt, state, move?.kind === 'ground' && !state.contact);
    const standing = (move?.kind === 'ground' || move?.kind === 'stop') && !state.contact, dip = absorb(dt, state);
    plant(dt, body, standing, state.ground, standing ? dip + gather + 0.045 * (state.guard ?? 0) : 0, state.speed < 0.3);   // (F32: a little lower in guard)   // after the blend, so a pinned leg never feeds the next one
    aboveGround(dt, body, !!move && state.onFloor && move.anchor !== 'path' && move.anchor !== 'hands' && !state.swim);
    stance = lead();
    sip(dt, state);
  }

  const TAKE = 0.16, AT_MOUTH = 0.46, DRUNK = 0.5, TOSS = 0.8;   // seconds into the gesture
  let vial = null, seen = 0;   // the one in her hand
  const empties = [];
  /** Drinking: her left hand takes a vial off the belt, tips it into her mouth and throws it away empty. */
  function sip(dt, { gesture, body }) {
    for (let i = empties.length - 1; i >= 0; i--) {
      const e = empties[i];
      if (e.mesh.position.y > e.floor) { e.speed.y -= 9.8 * dt; e.mesh.position.addScaledVector(e.speed, dt); e.mesh.rotateX(7 * dt); e.mesh.position.y = Math.max(e.mesh.position.y, e.floor); }
      if ((e.life -= dt) <= 0) { scene.remove(e.mesh); empties.splice(i, 1); }
    }
    const g = gesture?.kind === 'drink' ? gesture : null;
    if (vial && (!g || g.t >= TOSS)) {
      if (seen < DRUNK) scene.remove(vial);   // cut short: back on the belt, nothing spent
      else {
        vial.getObjectByName('vial_liquid').visible = false;
        empties.push({ mesh: vial, floor: body.y + 0.02, life: 8, speed: new THREE.Vector3(Math.cos(smooth.yaw), 0.6, -Math.sin(smooth.yaw)).multiplyScalar(1.4) });
      }
      belt.putBack();
      vial = null;
    }
    if (!g || g.t >= TOSS + 0.35) return;
    seen = g.t;
    const where = (n) => rig.byName[n].getWorldPosition(new THREE.Vector3());
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    const left = side.set(1, 0, 0).applyAxisAngle(UP, smooth.yaw);
    const raise = THREE.MathUtils.smoothstep(g.t, TAKE, AT_MOUTH), w = THREE.MathUtils.smoothstep(g.t, 0, TAKE) * (1 - THREE.MathUtils.smoothstep(g.t, TOSS, TOSS + 0.3));
    const tipping = THREE.MathUtils.smoothstep(g.t, AT_MOUTH - 0.08, DRUNK + 0.1) * (1 - THREE.MathUtils.smoothstep(g.t, TOSS - 0.08, TOSS + 0.1));
    twist('Head', swung.setFromAxisAngle(left, -0.45 * tipping), 1);
    const mouth = where('Head').addScaledVector(ahead, 0.1);
    mouth.y += 0.05;
    if (vial == null && g.t >= TAKE && g.t < TOSS) { const i = belt.take(); if (i >= 0) { vial = belt.make(i); scene.add(vial); } }
    const hip = where('Hips').addScaledVector(left, 0.17).addScaledVector(ahead, 0.08);
    const [upper, lower, tip] = ['LeftArm', 'LeftForeArm', 'LeftHand'];
    aimed.wrist.copy(hip).lerp(mouth.clone().addScaledVector(left, 0.09).addScaledVector(ahead, 0.07).setY(mouth.y - 0.07), raise);
    aimed.elbow.copy(where(upper)).addScaledVector(left, 0.16).addScaledVector(ahead, 0.12).y -= 0.34;
    reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
    for (const [bone, child] of [[upper, lower], [lower, tip]]) twist(bone, swung.setFromUnitVectors(where(child).sub(where(bone)).normalize(), bent[bone]), w);
    if (!vial) return;
    const hand = where(tip), held = hand.lerp(where('LeftHandMiddle1'), 0.8);
    const neck = new THREE.Vector3().copy(UP).lerp(mouth.clone().sub(held).normalize(), tipping).normalize();
    vial.quaternion.setFromUnitVectors(UP, neck);
    vial.position.copy(held).addScaledVector(neck, -0.04);
    drain(vial.getObjectByName('vial_liquid'), 1 - THREE.MathUtils.smoothstep(g.t, AT_MOUTH, TOSS - 0.06));   // G11
  }
  /** G11: el líquido baja mientras toma: se achica hacia el fondo del frasco (f = lo que queda, 1 lleno). */
  function drain(liquid, f) {
    if (!liquid) return;
    const u = liquid.userData;
    if (u.y0 === undefined) { u.y0 = liquid.position.y; u.s0 = liquid.scale.y; liquid.geometry.computeBoundingBox(); }
    liquid.visible = f > 0.01;
    liquid.scale.y = u.s0 * Math.max(f, 0.01);
    liquid.position.y = u.y0 + liquid.geometry.boundingBox.min.y * (u.s0 - liquid.scale.y);
  }

  const tilt = new THREE.Quaternion(), tipped = new THREE.Vector3();
  /** On the ground she leans into her curves and starts, and sits back when braking. Turns about her feet. */
  function lean(dt, { body, speed, crouch, strong, drift }, grounded) {
    // a curve is her path bending: the body's own heading swings with every stride and would rock her side to side
    const course = speed > 0.5 ? Math.atan2(drift.x, drift.z) : smooth.yaw;
    const turning = speed > 0.5 ? wrap(course - lastYaw) / Math.max(dt, 1e-4) : 0, accel = (speed - lastPace) / Math.max(dt, 1e-4);
    lastYaw = course; lastPace = speed;
    const upright = grounded ? (crouch ? 0.4 : 1) : 0;
    bank += (upright * THREE.MathUtils.clamp(turning * speed * 0.016, -0.28, 0.28) - bank) * (1 - Math.exp(-7 * dt));
    // with pewter burning she runs lower and further forward
    const driven = strong && speed > 5 ? 0.09 : 0;
    pitch += (upright * (THREE.MathUtils.clamp(accel * 0.009, -0.14, 0.16) + driven) - pitch) * (1 - Math.exp(-6 * dt));
    // pushing off hard, from a standstill or into a sharp turn, she gets down on her legs for a moment
    const hard = Math.max(accel - 5, 0) * 0.006 + Math.max(Math.abs(turning) * speed - 14, 0) * 0.002;
    gather += (upright * Math.min(hard, 0.09) - gather) * (1 - Math.exp(-(hard > gather ? 18 : 7) * dt));
    if (Math.abs(bank) + Math.abs(pitch) < 0.004) return;
    // rotating UP towards `d` turns about UP x d: forwards for the pitch, to her left for the bank
    ahead.set(0, 0, 1).applyAxisAngle(UP, smooth.yaw);
    side.crossVectors(UP, ahead);
    tilt.setFromAxisAngle(side, pitch).multiply(swung.setFromAxisAngle(ahead, -bank));
    root.quaternion.premultiply(tilt);   // over the rope's own turn, if any
    root.position.copy(tipped.copy(root.position).sub(body).applyQuaternion(tilt).add(body));
    root.updateMatrixWorld(true);
  }

  /** Standing, walking or sneaking, her head goes where the camera looks (not when it looks back at her). */
  function gaze(dt, { look, speed }, free) {
    const off = look ? wrap(look.yaw - smooth.yaw) : 0, on = free && look && speed < 3.5 && Math.abs(off) < 2.2;
    const ease = 1 - Math.exp(-5 * dt);
    gazeAt += ((on ? THREE.MathUtils.clamp(off, -1.1, 1.1) : 0) - gazeAt) * ease;
    gazeUp += ((on ? THREE.MathUtils.clamp(look.pitch, -0.45, 0.45) : 0) - gazeUp) * ease;
    if (Math.abs(gazeAt) + Math.abs(gazeUp) < 0.01) return;
    side.set(1, 0, 0).applyAxisAngle(UP, smooth.yaw + gazeAt);   // her left, once turned
    for (const [bone, part] of [['Spine2', 0.15], ['Neck', 0.35], ['Head', 0.4]]) {
      twist(bone, swung.setFromAxisAngle(UP, gazeAt * part), 1);
      twist(bone, swung.setFromAxisAngle(side, -gazeUp * part), 1);
    }
  }

  const entryOf = (bone) => rig.list.find((e) => e.bone === bone);

  function show() {
    root.visible = wanted && !!rig;
    man.object.visible = !root.visible;
    if (!cloak) return;
    if (cloakOn && !cloak.mesh.visible) cloak.reset();   // vuelve a colgar desde el cuello, no desde donde quedó
    cloak.mesh.visible = root.visible && cloakOn;
    for (const o of cloak.collar) o.visible = cloakOn;
  }

  const api = {
    object: root, ready: false, error: null,
    get on() { return wanted; },
    toggle(value = !wanted) { wanted = value; show(); api.update(); },
    /** La capa de bruma (G10: se pone y se saca desde el inventario). Solo se ve con Vin. */
    get cloak() { return cloakOn; },
    /** Las tiras de la capa (cloak.js), para los chequeos. */
    get cloakSim() { return cloak; },
    /** G6: el cinturón con los frascos (vial-belt.js); null hasta que carga Vin. */
    get belt() { return belt; },
    get root() { return root; },   // LG5: las mallas de Vin, para el aura
    wearCloak(on) {
      cloakOn = on;
      localStorage.setItem('capa', on ? '1' : '0');
      if (on && rig && !cloak) wearCloak(rig.model, rig.byName);
      show();
    },
    /** Where a bone is in the world (for the checks). */
    bone(name) { return rig?.byName[name]?.getWorldPosition(new THREE.Vector3()) ?? null; },
    /** `state`: what the controller is doing (see player.js); without it (a toggle) she just follows the stickman. */
    update(move) {
      if (!rig || !wanted) return;
      const J = man.joints;
      root.quaternion.identity();   // lean() tips her after everything is solved upright
      frame(pelvis, J.pelvis, J.neck, J.hipL, J.hipR).multiply(rig.pelvis0);
      frame(chest, J.pelvis, J.neck, J.shoulderL, J.shoulderR).multiply(rig.chest0);
      pose({});
      // the hips go where the stickman's pelvis is; everything else hangs from them
      root.updateMatrixWorld(true);
      root.position.add(to.subVectors(J.pelvis, rig.byName.Hips.getWorldPosition(from)));
      root.updateMatrixWorld(true);
      for (const name in bent) delete bent[name];
      const grip = GRIP.has(man.state);
      for (const chain of CHAINS) if (grip || !chain[5]) reach(chain);
      pose(bent);
      root.updateMatrixWorld(true);
      keepGuard(move?.guard > 1e-3);
      if (move) own(move.dt, move);
      if (cloak && cloakOn && move) { root.updateMatrixWorld(true); cloak.update(move.dt, move.onFloor ? move.body.y : -Infinity); }
    },
    /** Metres her clips travel per cycle, as measured on her (for the checks). */
    strides() { return Object.fromEntries(Object.entries(rig?.clips ?? {}).map(([k, c]) => [k, +c.stride.toFixed(2)])); },
    /** What is playing (for the checks): 'follow', 'ground' or 'kind#n'. */
    get move() { return key; },
    /** Every 'kind:clip' played so far (for the checks). */
    played: () => [...log],
  };

  function pose(solved) {
    for (const e of rig.list) {   // (parents come first)
      const name = e.bone.name, above = e.parent ? e.parent.now : e.above;
      if (name in TORSO) e.delta.copy(pelvis).slerp(chest, TORSO[name]);
      else if (LIMBS[name]) {
        aim(e.delta.copy(e.parent.delta), ...LIMBS[name], solved[name]);
        if (HINGE[name]) roll(e.delta, ...HINGE[name]);
      }
      else if (name === 'Neck') aim(e.delta.copy(chest), 'neck', 'head');
      else {   // clavicles, head, hands, fingers: rigid with their parent
        e.delta.copy(e.parent ? e.parent.delta : pelvis);
        e.now.multiplyQuaternions(above, e.local);
        e.bone.quaternion.copy(e.local);
        continue;
      }
      e.now.multiplyQuaternions(e.delta, e.world);
      e.bone.quaternion.multiplyQuaternions(inv.copy(above).invert(), e.now);
    }
  }
  return api;
}
