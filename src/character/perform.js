// Plays a power's choreography (skill-poses.js) over the pose Vin already has: hips and torso turned bone by bone, legs
// placed by IK. Standing it takes her whole body; on the move or in the air, from the waist up. The arms are rebuilt as
// joints from the bind pose, within human limits: aiming loose bones left their roll to chance and wrung the mesh.
import * as THREE from 'three';
import { SKILL_POSES } from './skill-poses.js';
import { HAND } from './hands.js';

const UP = new THREE.Vector3(0, 1, 0);
const CHEST = [0, 1.33, -0.04];   // Spine2 standing: arm targets ride along with it when she is not
const SIDES = [['Left', 'L', 1], ['Right', 'R', -1]];
const SPINE = ['Spine', 'Spine1', 'Spine2'];
const WRIST_BEND = 1.05;    // radians a hand may fold away from its forearm
const PRONATION = 1.45;     // radians the palm may turn either way from the neutral, handshake position
const FOLDED = 0.42, STRAIGHT = 0.985;   // nearest and farthest a wrist gets to its shoulder, of the arm's length
const TORSO_DEPTH = 0.15;   // no wrist closer to the spine than this
const DOWN = new THREE.Vector3(0, -1, 0);
const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);

/** A channel at `at` (0..1), from `rest` through its keys: smooth, never overshooting, holding after the last. */
export function sample(keys, name, at, rest, resolve = (v) => v) {
  const t = [0], p = [rest];
  for (const k of keys) if (k[name] !== undefined) { t.push(k.at); p.push(resolve(k[name])); }
  if (p.length === 1) return null;
  let i = t.length - 1;
  while (i > 0 && t[i] > at) i--;
  if (i === t.length - 1) return p[i];
  const h = t[i + 1] - t[i], u = (at - t[i]) / h, u2 = u * u, u3 = u2 * u;
  const slope = (j, c) => {
    if (j === 0 || j === t.length - 1) return 0;
    const a = (p[j][c] - p[j - 1][c]) / (t[j] - t[j - 1]), b = (p[j + 1][c] - p[j][c]) / (t[j + 1] - t[j]);
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  };
  return p[i].map((v, c) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * slope(i, c)
    + (3 * u2 - 2 * u3) * p[i + 1][c] + (u3 - u2) * h * slope(i + 1, c));
}

/** `reach`, `twist` and `bent` are skin.js's own two-bone IK and world-space bone turn; `bind(side)`: that arm in the bind
 * pose (facing +z): the directions of upper arm and forearm, and the world turns of the three bones. */
export function createPerformer({ bone, root, reach, twist, bent, bind }) {
  const where = (n) => bone(n).getWorldPosition(new THREE.Vector3());
  const turned = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
  const aimed = { elbow: new THREE.Vector3(), wrist: new THREE.Vector3() }, swung = new THREE.Quaternion();
  const ahead = new THREE.Vector3(), left = new THREE.Vector3(), basis = new THREE.Matrix4();
  const shapes = { Left: null, Right: null };
  let body = null, whole = 0, last = null;

  // her space (x to her left, y up from the floor, z forward) <-> the world
  const dirOut = (v) => new THREE.Vector3().addScaledVector(left, v[0]).addScaledVector(UP, v[1]).addScaledVector(ahead, v[2]);
  const dirIn = (d) => [d.dot(left), d.y, d.dot(ahead)];
  const out = (v) => dirOut(v).add(body);
  const into = (p) => dirIn(p.clone().sub(body));

  function limb(upper, lower, tip, target, pole) {
    aimed.wrist.copy(target);
    aimed.elbow.copy(pole);
    reach([upper, lower, tip, 'elbow', 'wrist'], aimed);
    for (const [b, child] of [[upper, lower], [lower, tip]]) twist(b, swung.setFromUnitVectors(where(child).sub(where(b)).normalize(), bent[b]), 1);
  }

  /** Where a hand's fingers point and where its palm faces. */
  function facing(side, dir) {
    const f = where(`${side}HandMiddle1`).sub(where(`${side}Hand`)).normalize();
    const palm = f.clone().cross(where(`${side}HandPinky1`).sub(where(`${side}HandIndex1`))).multiplyScalar(-dir).normalize();
    return [f, palm];
  }
  function frameOf(f, side) {
    const p = side.clone().addScaledVector(f, -side.dot(f)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(f, p, f.clone().cross(p)));
  }
  const parentQ = new THREE.Quaternion();
  function setWorld(name, q, weight) {
    const b = bone(name);
    b.parent.getWorldQuaternion(parentQ);
    b.quaternion.slerp(parentQ.invert().multiply(q), weight);
    b.updateMatrixWorld(true);
  }

  /** One arm: wrist to `goal`, elbow towards `hint` (both in her space), the hand as `fingers` and `palm` ask as far as a
   * wrist can. `weight` blends it over the pose underneath. */
  function arm(side, dir, goal, hint, fingers, palm, weight, yawed) {
    const upper = `${side}Arm`, lower = `${side}ForeArm`, tip = `${side}Hand`;
    // the collarbone goes with the arm, or the shoulder caves in when it is raised or drawn back
    const from = into(where(upper)), long = where(upper).distanceTo(where(lower)) + where(lower).distanceTo(where(tip));
    const high = THREE.MathUtils.clamp((goal[1] - from[1]) / long, 0, 1), fore = THREE.MathUtils.clamp((goal[2] - from[2]) / long, -1, 1);
    twist(`${side}Shoulder`, turned(ahead, dir * 0.4 * high), weight);
    twist(`${side}Shoulder`, turned(UP, -dir * 0.22 * fore), weight);

    const S = where(upper), a = S.distanceTo(where(lower)), c = where(lower).distanceTo(where(tip));
    const target = out(goal), spine = new THREE.Line3(where('Hips'), where('Neck'));
    const core = spine.closestPointToPoint(target, true, new THREE.Vector3()), off = target.clone().sub(core);
    if (off.length() < TORSO_DEPTH) target.copy(core).add(off.addScaledVector(ahead, 0.05).setLength(TORSO_DEPTH));

    const D = target.sub(S), d = THREE.MathUtils.clamp(D.length(), FOLDED * (a + c), STRAIGHT * (a + c));
    D.normalize();
    // the elbow never turns into her body, and has a say from behind when the hint lines up with the arm
    const bend = dirOut([dir * Math.max(hint[0] * dir, 0), hint[1], hint[2]]).normalize().add(dirOut([dir * 0.3, -0.1, -0.3]));
    bend.addScaledVector(D, -bend.dot(D)).normalize();
    const along = (a * a + d * d - c * c) / (2 * d);
    const elbow = S.clone().addScaledVector(D, along).addScaledVector(bend, Math.sqrt(Math.max(a * a - along * along, 0)));
    const u = elbow.clone().sub(S).normalize(), f = S.clone().addScaledVector(D, d).sub(elbow).normalize();
    const hinge = bend.clone().cross(D).normalize();   // the axis the elbow folds about

    const rest = bind(side), forward = new THREE.Vector3(0, 0, 1).applyQuaternion(yawed);
    const u0 = rest.upper.clone().applyQuaternion(yawed), f0 = rest.lower.clone().applyQuaternion(yawed);
    const swingFrom = (v0, v) => frameOf(v, hinge).multiply(frameOf(v0, v0.clone().cross(forward)).invert());
    setWorld(upper, swingFrom(u0, u).multiply(yawed).multiply(rest.arm), weight);

    const neutral = swingFrom(f0, f);   // forearm and hand with the thumb as the fold leaves it
    const wrist = new THREE.Quaternion();
    if (fingers) {
      const bent0 = f.angleTo(fingers);
      wrist.setFromUnitVectors(f, fingers).slerp(new THREE.Quaternion(), Math.max(1 - WRIST_BEND / Math.max(bent0, 1e-4), 0));
    }
    let roll = 0;
    if (palm) {
      const have = DOWN.clone().applyQuaternion(neutral), want = palm.clone().applyQuaternion(wrist.clone().invert());
      want.addScaledVector(f, -want.dot(f));
      const sure = THREE.MathUtils.smoothstep(want.length(), 0.2, 0.7);
      roll = THREE.MathUtils.clamp(Math.atan2(f.dot(have.clone().cross(want)), have.dot(want)), -PRONATION, PRONATION) * sure;
    }
    // most of the turn is the forearm's: left to the wrist alone it wrings like a cloth
    setWorld(lower, turned(f, 0.65 * roll).multiply(neutral).multiply(yawed).multiply(rest.fore), weight);
    setWorld(tip, wrist.multiply(turned(f, roll)).multiply(neutral).multiply(yawed).multiply(rest.hand), weight);
  }

  /** `full`: the power has her whole body (she is standing). */
  function update(dt, g, at0, yaw, full) {
    const spec = g?.kind === 'skill' && SKILL_POSES[g.clip];
    if (!spec) { last = null; shapes.Left = shapes.Right = null; return; }
    if (last !== g) { last = g; whole = full ? 1 : 0; }
    whole += ((full ? 1 : 0) - whole) * (1 - Math.exp(-12 * dt));
    body = at0;
    ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
    left.set(ahead.z, 0, -ahead.x);

    const { keys } = spec, lands = g.n;
    const at = g.t < lands ? spec.hit * g.t / lands : spec.hit + (1 - spec.hit) * Math.min((g.t - lands) / (g.dur - lands), 1);
    const w = 1 - THREE.MathUtils.smoothstep(at, 0.86, 1);
    const number = (name) => (sample(keys, name, at, [0], (v) => [v])?.[0] ?? 0) * w;
    const vector = (name, size) => (sample(keys, name, at, Array(size).fill(0)) ?? Array(size).fill(0)).map((v) => v * w);
    const hip = vector('hips', 3), head = vector('head', 2);
    const lean = number('lean'), turn = number('turn'), tilt = number('tilt'), shake = number('shake'), run = number('run');

    const chest = into(where('Spine2'));
    const feet = SIDES.map(([side]) => ({ at: into(where(`${side}Foot`)), flat: bone(`${side}Foot`).getWorldQuaternion(new THREE.Quaternion()) }));
    root.position.add(dirOut(hip).multiplyScalar(whole));
    root.updateMatrixWorld(true);

    const low = 0.3 * whole;   // the hips take part of every torso turn
    for (const [axis, angle] of [[UP, turn], [left, lean], [ahead, tilt]]) {
      twist('Hips', turned(axis, angle * low), 1);
      for (const b of SPINE) twist(b, turned(axis, angle * (1 - low) / 3), 1);
    }
    const torso = turned(ahead, tilt).multiply(turned(left, lean)).multiply(turned(UP, turn));
    const nod = left.clone().applyAxisAngle(UP, turn + head[0]);
    for (const [b, part] of [['Neck', 0.45], ['Head', 0.55]]) {
      twist(b, turned(UP, head[0] * part), 1);
      twist(b, turned(nod, head[1] * part), 1);
    }
    const skull = turned(nod, head[1]).multiply(turned(UP, head[0])).multiply(torso);

    if (whole > 0.01) {
      SIDES.forEach(([side, k, dir], i) => {
        const key = sample(keys, `${k}f`, at, feet[i].at);
        let goal = key ? mix(feet[i].at, key, w * whole) : feet[i].at;
        if (run > 0) {   // charging: long driving strides under the lowered shoulder
          const step = g.t * 19 + (dir > 0 ? 0 : Math.PI);
          goal = mix(goal, [dir * 0.11, 0.14 + 0.34 * Math.max(0, Math.cos(step)), 0.08 + 0.42 * Math.sin(step)], run * whole);
        }
        const target = out(goal), pole = where(`${side}UpLeg`).add(target).multiplyScalar(0.5).addScaledVector(ahead, 0.6).addScaledVector(left, dir * 0.08);
        limb(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, target, pole);
        const foot = bone(`${side}Foot`);   // the sole stays as it was
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(feet[i].flat));
        foot.updateMatrixWorld(true);
      });
    }

    const shift = chest.map((v, i) => (v - CHEST[i]) * (1 - whole));
    const anchors = { head: ['Head', skull], chest: ['Spine2', torso], hips: ['Hips', turned(UP, turn * low)] };
    const place = (v) => {
      if (typeof v[0] !== 'string') return v.map((x, i) => x + shift[i]);
      const [name, q] = anchors[v[0]];
      return into(where(name).add(dirOut(v.slice(1)).applyQuaternion(q)));
    };
    const yawed = turned(UP, yaw), weight = w * THREE.MathUtils.smoothstep(at, 0, 0.16);
    for (const [side, k, dir] of SIDES) {
      const now = into(where(`${side}Hand`));
      const key = sample(keys, k, at, now, place);
      if (!key) continue;
      const goal = key.slice();
      if (shake) for (let c = 0; c < 3; c++) goal[c] += shake * Math.sin(g.t * (61 + 9 * c) + c + dir);
      const shoulder = into(where(`${side}Arm`));
      const natural = [shoulder[0] + dir * 0.55, shoulder[1] - 1, shoulder[2] - 0.55];
      const point = sample(keys, `${k}e`, at, natural, place) ?? natural;
      const [f, p] = facing(side, dir);
      const want = (name, now0) => { const v = sample(keys, `${k}${name}`, at, dirIn(now0)); return v && dirOut(v).normalize(); };
      arm(side, dir, goal, point.map((v, i) => v - shoulder[i]), want('d', f), want('p', p), weight, yawed);
    }
    if (shake) { twist('Spine2', turned(left, shake * 2 * Math.sin(g.t * 57)), 1); twist('Head', turned(UP, shake * 2.5 * Math.sin(g.t * 47)), 1); }

    const spin = (sample(keys, 'spin', at, [0], (v) => [v])?.[0] ?? 0) * whole;
    if (spin) {
      const q = turned(UP, spin);
      root.quaternion.premultiply(q);
      root.position.sub(body).applyQuaternion(q).add(body);
      root.updateMatrixWorld(true);
    }

    for (const [side, k] of SIDES) {
      let name = null;
      for (const key of keys) if (key[`${k}h`] && key.at - 0.07 <= at) name = key[`${k}h`];
      shapes[side] = at < 0.9 && name ? HAND[name] : null;
    }
  }

  return { update, shape: (side) => shapes[side] };
}
