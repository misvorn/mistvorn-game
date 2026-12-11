// Un monigote dibujado con palos y bolitas (dos InstancedMesh: dos llamadas de dibujo). Quieto, caminando, corriendo,
// esprintando, saltando y pasando obstáculos se mueve con clips reales de un atleta (clips.js, horneados de los héroes de
// Godot), mezclados por velocidad y con la fase atada a lo que avanza. Lo demás es procedural, y queda debajo de los clips:
//   - Pasos de verdad: cada pie se clava en el piso mientras apoya y en el aire va de donde despegó a donde va a
//     pisar, calculado para que el cuerpo pase por encima a mitad del apoyo. Así no patina nunca, a cualquier
//     velocidad. Caminar y correr son el mismo ciclo: con la velocidad crece el paso, se acorta el apoyo (de 62 % del
//     ciclo a 35 %, con un rato en el aire) y el cuerpo pasa de subir sobre el pie a bajar sobre él.
//   - Quieto: si un pie quedó lejos de su lugar, da un paso corto hasta él (de a uno).
//   - Piernas y brazos: IK de dos huesos, rodillas hacia adelante. Los brazos van contra las piernas (los saca de
//     dónde están los pies) y se doblan más corriendo.
//   - Saltar y caer: en el aire las piernas se recogen subiendo y se estiran bajando, los brazos se abren; al tocar
//     el piso un resorte agacha el cuerpo según lo fuerte de la caída.
//   - Agachado: la cadera baja y el torso se inclina; las piernas siguen dando pasos de verdad, más cortos.
//   - Voltereta: el cuerpo se hace un ovillo (una pose fija, alrededor de un centro a la altura de la espalda) que
//     gira una vuelta entera hacia adelante mientras avanza; entra y sale mezclándose con la pose de andar.
//   - Dash: el cuerpo se tira adelante y los brazos van atrás.
//   - Deslizarse, nadar y colgarse: poses armadas a mano respecto del cuerpo (nadando, con brazadas y patadas que
//     se mueven con el tiempo), mezcladas con un resorte con la pose de andar.
// Lo que cambia (velocidad, inclinación, brazos, agachada) pasa por resortes: no hay mezclas que se corten.
//   const man = createStickman({ height });  scene.add(man.object);
//   cada cuadro: man.update(dt, { position, velocity, onFloor, crouch, roll, dash, pose, face })   (position: el punto
//   del piso bajo el cuerpo; crouch: si va agachado; roll: cuánto lleva de la voltereta, 0 a 1, o null; dash: 1 a 0;
//   pose: 'slide', 'swim', 'hang' o null; face: hacia dónde mira si no anda, p. ej. colgado de cara a la pared)
import { createRagdoll } from './ragdoll.js';
import { REACTIONS, MOODS, ATTACK_POSES, REST, poseAt, weightAt } from './reactions.js';
import * as THREE from 'three';
import { nearFade } from '../paint.js';
import { JOINTS, CLIPS, POSE_SIZE, addSample } from './clips.js';

const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x) => x * x * (3 - 2 * x);
/** Acerca `v` a `to` con un resorte exponencial de `rate` por segundo. */
const approach = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));

export function createStickman({ height = 1.7, color = 0xd9d2c5, groundAt = () => 0, cast = null, heavy = 0 } = {}) {
  const h = height;   // (LF2: `heavy` 0 a 1, el paso pesado del koloss: base ancha, sin vuelo al correr, brazos sueltos; 0 es el de siempre)
  // medidas (fracciones del alto, de un cuerpo promedio)
  const THIGH = 0.245 * h, SHIN = 0.245 * h, LEG = THIGH + SHIN, ANKLE = 0.045 * h, FOOT = 0.12 * h;
  const SPINE = 0.27 * h, NECK = 0.05 * h, HEAD = 0.065 * h, HIP_W = 0.055 * h, SHOULDER_W = 0.11 * h;
  const UPPER = 0.17 * h, FORE = 0.16 * h, STANCE_W = (0.06 + 0.05 * heavy) * h;

  // articulaciones (en el mundo)
  const J = {};
  for (const n of ['pelvis', 'chest', 'neck', 'head', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR',
    'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR']) J[n] = new THREE.Vector3();
  const SEGMENTS = [['pelvis', 'chest', 0.032], ['chest', 'neck', 0.02], ['hipL', 'hipR', 0.024], ['shoulderL', 'shoulderR', 0.024],
    ['hipL', 'kneeL', 0.024], ['kneeL', 'ankleL', 0.022], ['ankleL', 'toeL', 0.018], ['hipR', 'kneeR', 0.024], ['kneeR', 'ankleR', 0.022],
    ['ankleR', 'toeR', 0.018], ['shoulderL', 'elbowL', 0.02], ['elbowL', 'handL', 0.018], ['shoulderR', 'elbowR', 0.02], ['elbowR', 'handR', 0.018]];
  const BALLS = [['head', HEAD / h], ['handL', 0.024], ['handR', 0.024], ['kneeL', 0.026], ['kneeR', 0.026], ['elbowL', 0.022],
    ['elbowR', 0.022], ['shoulderL', 0.026], ['shoulderR', 0.026], ['hipL', 0.028], ['hipR', 0.028], ['ankleL', 0.022],
    ['ankleR', 0.022], ['pelvis', 0.036], ['chest', 0.034], ['neck', 0.022]];
  const material = nearFade(new THREE.MeshLambertMaterial({ color }));
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), material, SEGMENTS.length);
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), material, BALLS.length);
  const object = new THREE.Group().add(sticks, balls);
  for (const m of [sticks, balls]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }

  // estado
  const body = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, 1), right = new THREE.Vector3(-1, 0, 0);
  let drop = 0, dropV = 0, airLead = 0, time = 0, heading = 0, speed = 0, phase = Math.random(), wasOnFloor = true, lastVy = 0, prevSpeed = 0;
  let lean = 0, crouch = 0, crouchV = 0, air = 0, run = 0, gait = 0, low = 0, dashing = 0, rolling = null;
  // el ovillo de la voltereta, respecto de su centro: [adelante, arriba] en fracciones del alto (más el costado de cada lado)
  const TUCK = { pelvis: [-0.05, -0.09], chest: [0.08, 0.1], neck: [0.12, 0.13], head: [0.17, 0.1], knee: [0.15, 0.02],
    ankle: [-0.04, -0.17], toe: [0.03, -0.21], elbow: [0.17, -0.03], hand: [0.15, -0.13] };
  const TUCK_R = 0.24;
  // las otras poses, respecto de `position`: [adelante, arriba] de cada articulación (L y R: izquierda y derecha)
  const POSES = {
    slide: () => ({ pelvis: [0, 0.12], chest: [-0.12, 0.36], neck: [-0.14, 0.41], head: [-0.13, 0.49],
      kneeL: [0.24, 0.1], ankleL: [0.48, 0.05], toeL: [0.55, 0.1], kneeR: [0.2, 0.2], ankleR: [0, 0.03], toeR: [-0.06, 0.02],
      elbowL: [-0.22, 0.22], handL: [-0.3, 0.08], elbowR: [-0.02, 0.24], handR: [0.12, 0.3] }),
    swim: (t) => {
      const kick = (k) => 0.04 * Math.sin(t * 9 + k * Math.PI);
      const stroke = (k) => { const a = t * 3.2 + k * Math.PI; return [[0.08 + 0.17 * Math.cos(a), -0.06 + 0.09 * Math.sin(a)], [0.12 + 0.3 * Math.cos(a), -0.08 + 0.16 * Math.sin(a)]]; };
      const [eL, hL] = stroke(0), [eR, hR] = stroke(1);
      return { head: [0.1, 0.05], neck: [0.03, 0], chest: [-0.03, -0.03], pelvis: [-0.3, -0.07],
        kneeL: [-0.54, -0.09 + kick(0)], ankleL: [-0.78, -0.1 + kick(0) * 2], toeL: [-0.85, -0.13 + kick(0) * 2],
        kneeR: [-0.54, -0.09 + kick(1)], ankleR: [-0.78, -0.1 + kick(1) * 2], toeR: [-0.85, -0.13 + kick(1) * 2],
        elbowL: eL, handL: hL, elbowR: eR, handR: hR };
    },
    // corriendo pared arriba: dos zancadas contra la pared y los brazos buscando el borde
    climb: (t) => {
      const k = Math.sin(t * 16) * 0.5 + 0.5, mix = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const up = { knee: [0.18, 0.48], ankle: [0.09, 0.27], toe: [0.14, 0.23], elbow: [0.12, 1.02], hand: [0.17, 1.18] };
      const dn = { knee: [0.07, 0.24], ankle: [-0.05, 0.03], toe: [0.02, 0.01], elbow: [0.14, 0.8], hand: [0.2, 0.93] };
      const j = {};
      for (const n of Object.keys(up)) { j[`${n}L`] = mix(up[n], dn[n]); j[`${n}R`] = mix(dn[n], up[n]); }
      return { pelvis: [-0.06, 0.5], chest: [0.02, 0.77], neck: [0.04, 0.82], head: [0.06, 0.9], ...j };
    },
    hang: (t) => ({ pelvis: [0.02, 0.53], chest: [0.06, 0.8], neck: [0.07, 0.85], head: [0.06, 0.92],
      kneeL: [0.07, 0.29], ankleL: [0.03 + 0.01 * Math.sin(t * 2), 0.05], toeL: [0.1, 0.03],
      kneeR: [0.05, 0.29], ankleR: [0.01, 0.06], toeR: [0.08, 0.04],
      elbowL: [0.11, 1.02], handL: [0.16, 1.18], elbowR: [0.11, 1.02], handR: [0.16, 1.18] }),
  };
  const poseW = { slide: 0, swim: 0, hang: 0, climb: 0 };
  let bank = 0, lastHeading = 0;   // la inclinación en las curvas   // (radio del ovillo: el centro va a esta altura y rueda sin patinar)
  const arm = [{ swing: 0, out: 0.12, bend: 0.3 }, { swing: 0, out: 0.12, bend: 0.3 }];
  // pies: dónde está el tobillo proyectado al piso; si apoya; si está en el aire, de dónde salió y cuánto lleva
  const feet = [0, 1].map((i) => ({ side: i ? -1 : 1, pos: new THREE.Vector3(), planted: true, from: new THREE.Vector3(),
    goal: new THREE.Vector3(), rel: new THREE.Vector3(), relGoal: new THREE.Vector3(), s: 0, dur: 0.3, fresh: false, step: false, ankle: new THREE.Vector3(), pitch: 0 }));
  let started = false;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const side = (i) => feet[i].side;   // +1 izquierda, -1 derecha
  // cuánto está el pie delante del cuerpo, en la dirección en que anda (F27: de lado o hacia atrás, no es adonde mira)
  const mv = new THREE.Vector3();
  const ahead = (i) => tmp.subVectors(feet[i].pos, body).dot(mv);

  /** Dónde se para el pie `i` estando quieto. */
  const home = (i, out) => out.copy(body).addScaledVector(right, -side(i) * STANCE_W).addScaledVector(fwd, side(i) * 0.015 * h);

  /** IK de dos huesos: de `a` hacia `target` con largos `l1`, `l2`; el codo/rodilla sale hacia `pole`. */
  const ikD = new THREE.Vector3(), ikN = new THREE.Vector3();
  function twoBone(a, target, l1, l2, pole, mid, end) {
    const d = ikD.subVectors(target, a), len = Math.min(d.length(), (l1 + l2) * 0.999);
    d.setLength(len);
    end.copy(a).add(d);
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), y = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    const n = ikN.copy(pole).addScaledVector(d, -pole.dot(d) / (len * len)).normalize();
    mid.copy(a).addScaledVector(d, x / len).addScaledVector(n, y);
  }

  /** Despega desde donde se ve el tobillo (con el talón levantado está más arriba y atrás que `pos`). */
  const liftFrom = (f) => { f.from.copy(f.ankle).addScaledVector(UP, -ANKLE); f.pos.copy(f.from); };

  /** El arco de un pie en el aire: de `from` a `goal`, `s` de 0 a 1, `lift` de alto. */
  function swingTo(f, s, lift) {
    const k = smooth(s);
    f.pos.lerpVectors(f.from, f.goal, k);
    f.pos.y = THREE.MathUtils.lerp(f.from.y, f.goal.y, k) + Math.sin(Math.PI * s) * lift;
  }

  function update(dt, { position, velocity, onFloor, crouch: crouched = false, roll = null, dash = 0, pose = null, poseT = 0, style = 'vault', face = null, impact = null, gesture = null, swing: tether = null, cues = [], brace = null, strong = false, reaction = null, aim = null }) {
    time += dt;
    body.copy(position);
    const vx = velocity.x, vz = velocity.z, flat = Math.hypot(vx, vz);
    if (!started) {
      started = true;
      for (let i = 0; i < 2; i++) { home(i, feet[i].pos); feet[i].pos.y = groundAt(feet[i].pos.x, feet[i].pos.z); }
    }
    // rumbo y velocidad, suaves
    if (flat > 0.3) {
      // (F27: `aim`, peleando: el cuerpo mira al rival y camina de lado o hacia atrás)
      const want = aim ? Math.atan2(aim.x, aim.z) : Math.atan2(vx, vz);
      // (nadando o deslizándose el cuerpo va acostado: girarlo rápido barre los pies a mucha velocidad)
      const turnRate = pose === 'swim' || pose === 'slide' ? 3 : 10;
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * (1 - Math.exp(-turnRate * dt));
    }
    if (face && flat <= 0.3) {
      const want = Math.atan2(face.x, face.z);
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * (1 - Math.exp(-14 * dt));
    }
    const turning = Math.atan2(Math.sin(heading - lastHeading), Math.cos(heading - lastHeading)) / Math.max(dt, 1e-4);
    lastHeading = heading;
    bank = approach(bank, onFloor && !pose ? THREE.MathUtils.clamp(turning * speed * 0.016, -0.35, 0.35) : 0, 7, dt);
    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    right.crossVectors(fwd, UP);
    if (aim && flat > 0.1) mv.set(vx / flat, 0, vz / flat); else mv.copy(fwd);
    const lat = Math.abs(mv.dot(right));   // 1 caminando de costado
    speed = approach(speed, flat, 12, dt);
    const accel = (speed - prevSpeed) / Math.max(dt, 1e-4);
    prevSpeed = speed;
    run = approach(run, THREE.MathUtils.smoothstep(speed, 2.2, 3.6) * (1 - 0.65 * heavy), 6, dt);   // (LF2: pesado, nunca llega a la fase de vuelo)
    gait = approach(gait, speed > 0.25 ? 1 : 0, 8, dt);
    air = approach(air, onFloor ? 0 : 1, onFloor ? 14 : 9, dt);
    low = approach(low, crouched ? 1 : 0, 9, dt);
    dashing = approach(dashing, dash > 0 ? 1 : 0, dash > 0 ? 20 : 6, dt);

    // aterrizar: el resorte de la agachada recibe la caída; despegar: se estira un poco
    if (onFloor && !wasOnFloor) {
      crouchV += Math.min(-lastVy, 12) * 0.11;
      // apoya el pie de adelante; andando, el de atrás sigue su paso (apoyar los dos abiertos en zancada dejaba la
      // cadera en el piso)
      const front = ahead(0) >= ahead(1) ? 0 : 1;
      feet.forEach((f, i) => {
        f.step = false;
        if (i === front || speed < 0.25) { f.planted = true; f.pos.y = groundAt(f.pos.x, f.pos.z); return; }
        f.planted = false; f.pos.y -= ANKLE; f.from.copy(f.pos); f.goal.copy(f.pos); f.s = 0; f.dur = 0.18; f.fresh = true;
      });
    }
    if (!onFloor && wasOnFloor) {
      crouchV -= 0.25;
      airLead = ahead(0) >= ahead(1) ? 0 : 1;   // la que va adelante en el aire, fija todo el salto
      // en el aire `pos` es el tobillo: sale de donde se ve (deslizándose o rodando, no de donde iba el paso)
      feet.forEach((f, i) => { f.rel.subVectors(J[i ? 'ankleR' : 'ankleL'], body); f.relGoal.copy(f.rel); });
    }
    wasOnFloor = onFloor;
    lastVy = velocity.y ?? 0;
    const K = 140;
    crouchV += (-K * crouch - 2 * Math.sqrt(K) * crouchV) * dt;
    crouch = THREE.MathUtils.clamp(crouch + crouchV * dt, -0.04 * h, 0.3 * h);

    // el ciclo de los pasos
    // el ciclo va con la velocidad de verdad (la suavizada se atrasa y, al acelerar de golpe, los pies quedaban atrás)
    const step = Math.min(h * (0.22 + 0.13 * flat) * (1 + 0.4 * heavy) * (1 - 0.3 * low) * (1 - 0.4 * lat), 1.2 * h), stride = 2 * step;   // (de costado, pasos cortos)
    const duty = THREE.MathUtils.lerp(0.62 + 0.08 * heavy, 0.3 + 0.2 * heavy, run);
    const lift = THREE.MathUtils.lerp(0.07, 0.2, run) * (1 - 0.4 * heavy) * h;
    if (onFloor && speed > 0.25) {
      // El ciclo solo decide cuándo despega cada pie (al pasar su fase por 0); el arco lo lleva el reloj de cada pie.
      // Un pie apoyado que quedó muy atrás (al acelerar de golpe, al caer corriendo) despega ya, y el ciclo sigue
      // desde él. Así ni la fase ni la velocidad, que cambian de golpe, hacen saltar a un pie.
      const before = phase, cycle = stride / Math.max(flat, 0.1), swing = 1 - duty;
      phase = (phase + dt / cycle) % 1;
      for (let i = 0; i < 2; i++) {
        const f = feet[i], qq = (phase + i * 0.5) % 1, was = (before + i * 0.5) % 1;
        const behind = -ahead(i) - (duty * stride) / 2;
        // (caminando, solo si el otro apoya; corriendo, los dos en el aire es la fase de vuelo)
        if ((f.planted || f.step) && (qq < was || (behind > 0.04 * h && (feet[1 - i].planted || run > 0.5)))) {
          if (qq >= was) phase = (1 - i * 0.5) % 1;   // despegó antes de tiempo: el ciclo sigue desde este pie
          f.planted = false; f.step = false; liftFrom(f); f.s = 0;
          f.dur = THREE.MathUtils.clamp(swing * cycle, 0.14, 0.45);
          f.goal.copy(f.pos);
          f.fresh = true;
        }
        if (f.planted) continue;
        // donde va a pisar: lo que avanza el cuerpo hasta entonces, más medio apoyo adelante. Lo sigue con un
        // resorte: si la velocidad cambia de golpe, el lugar no salta (y el pie tampoco)
        f.s = Math.min(f.s + dt / f.dur, 1);
        // (corriendo apoya más cerca: bien adelante, la cadera tenía que bajar mucho para llegar)
        tmp.copy(body).addScaledVector(velocity, (1 - f.s) * f.dur).addScaledVector(mv, (duty * stride) / 2 * (1 - 0.35 * run))
          .addScaledVector(right, -side(i) * STANCE_W * (1 - 0.4 * run));
        // F27: de costado cada pie se queda de su lado (los pies no se cruzan): a lo sumo se juntan
        const own = -side(i), across = tmp2.subVectors(tmp, body).dot(right) * own;
        if (lat > 0.2 && across < 0.4 * STANCE_W) tmp.addScaledVector(right, own * (0.4 * STANCE_W - across));
        tmp.y = groundAt(tmp.x, tmp.z);
        if (f.fresh) { f.goal.copy(tmp); f.fresh = false; } else f.goal.lerp(tmp, 1 - Math.exp(-12 * dt));
        swingTo(f, f.s, lift);
        if (f.s >= 1) { f.planted = true; f.pos.copy(f.goal); }
      }
    } else if (onFloor) {
      // quieto: termina los pasos a medias y acomoda los pies de a uno
      const moving = feet.find((f) => !f.planted);
      for (let i = 0; i < 2; i++) {
        const f = feet[i];
        home(i, f.goal); f.goal.y = groundAt(f.goal.x, f.goal.z);
        if (!f.planted) {
          if (!f.step) { f.step = true; f.s = 0; liftFrom(f); }
          f.s = Math.min(f.s + dt / 0.28, 1);
          swingTo(f, f.s, 0.05 * h);
          if (f.s >= 1) { f.planted = true; f.step = false; f.pos.copy(f.goal); }
        } else if (!moving && f.pos.distanceTo(f.goal) > 0.07 * h) {
          f.planted = false; f.step = true; f.s = 0; liftFrom(f);
        }
      }
      // al volver a andar arranca enseguida el pie que quedó más atrás (su fase está por pasar por 0)
      phase = ahead(0) < ahead(1) ? 0.999 : 0.499;
    } else {
      // en el aire: subiendo se recogen, bajando se estiran hacia el piso
      const rising = THREE.MathUtils.smoothstep(lastVy, -3, 2);
      for (let i = 0; i < 2; i++) {
        const f = feet[i];
        f.planted = false; f.step = false;
        // respecto del cuerpo: si no, cayendo rápido los pies quedan atrás
        // corriendo, en zancada: una pierna adelante y la otra atrás con el talón arriba
        const lead = i === airLead;
        tmp.set(0, (rising * 0.25 + 0.04 + (lead ? 0 : 0.12 * run)) * h, 0).addScaledVector(right, -side(i) * STANCE_W)
          .addScaledVector(fwd, (lead ? 0.1 + 0.16 * run : -0.07 - 0.22 * run) * h * (0.6 + 0.4 * rising));
        // dos resortes en cadena: el pie arranca a moverse de a poco, no de golpe
        f.relGoal.lerp(tmp, 1 - Math.exp(-16 * dt));
        f.rel.lerp(f.relGoal, 1 - Math.exp(-16 * dt));
        f.pos.addVectors(body, f.rel);   // (en el aire `pos` ya es el tobillo)
      }
    }

    // la cadera: sube sobre el pie al caminar, baja sobre él al correr; nunca más alta de lo que alcanzan las piernas
    const mid = Math.cos(4 * Math.PI * (phase - (1 - duty / 2)));
    const bob = gait * (1 - air) * (THREE.MathUtils.lerp(0.012 - 0.04 * heavy, -0.03, run) * h * mid);   // (LF2: pesado, la cadera cae sobre cada pie)
    const pelvisY = body.y + ANKLE + LEG * THREE.MathUtils.lerp(0.965, 0.93, run) * (1 - 0.32 * low) + bob - crouch
      + Math.sin(time * 1.6) * 0.003 * h * (1 - gait);
    J.pelvis.copy(body).addScaledVector(right, gait * (1 - run) * (0.012 + 0.03 * heavy) * h * Math.sin(2 * Math.PI * phase));
    J.pelvis.y = pelvisY;
    const twist = gait * (0.1 + 0.1 * heavy) * Math.sin(2 * Math.PI * phase) * (1 - air);
    const hipAxis = tmp2.copy(right).applyAxisAngle(UP, twist);
    for (let i = 0; i < 2; i++) J[i ? 'hipR' : 'hipL'].copy(J.pelvis).addScaledVector(hipAxis, -side(i) * HIP_W);
    let target = 0;
    if (onFloor) {
      let lower = 0;
      for (let i = 0; i < 2; i++) {
        if (!feet[i].planted) continue;
        const hip = J[i ? 'hipR' : 'hipL'], f = feet[i].pos;
        const horiz = Math.hypot(hip.x - f.x, hip.z - f.z), reach = LEG * 0.995;
        const top = f.y + ANKLE + Math.sqrt(Math.max(reach * reach - horiz * horiz, 0));
        lower = Math.max(lower, hip.y - top);
      }
      target = Math.min(lower, 0.1 * h);   // más que esto, que se estire la pierna (el IK no pasa del largo)
    }
    // un resorte crítico (ω = 22): de golpe, la cadera saltaba cuando un pie apoyaba lejos o despegaba; mientras
    // tanto la pierna se estira lo que le falte (el IK no pasa del largo)
    dropV += (484 * (target - drop) - 44 * dropV) * dt;
    drop += dropV * dt;
    J.pelvis.y -= drop; J.hipL.y -= drop; J.hipR.y -= drop;

    // el torso: se inclina con la velocidad, al acelerar y al agacharse
    lean = approach(lean, THREE.MathUtils.clamp(0.04 + 0.22 * heavy * gait + 0.035 * speed + THREE.MathUtils.clamp(accel, -6, 6) * 0.02 + crouch / h * 1.2 - air * 0.05 + 0.4 * low + 0.7 * dashing, -0.2, 1.1), 8, dt);
    const spine = tmp.copy(UP).applyAxisAngle(right, -lean).applyAxisAngle(fwd, -bank);
    J.chest.copy(J.pelvis).addScaledVector(spine, SPINE);
    J.neck.copy(J.chest).addScaledVector(spine.lerp(UP, 0.5).normalize(), NECK);
    J.head.copy(J.neck).addScaledVector(UP, HEAD * 1.1).addScaledVector(fwd, 0.01 * h);

    // piernas: IK hasta el tobillo. Apoyado, el pie gira sobre la punta: cuanto más atrás queda, más levanta el talón
    // (así la pierna llega sin que la cadera baje tanto). En el aire apunta un poco abajo.
    for (let i = 0; i < 2; i++) {
      const f = feet[i], s = i ? 'R' : 'L', hip = J[`hip${s}`];
      const behind = -tmp.subVectors(f.pos, hip).dot(fwd);
      f.pitch = approach(f.pitch, f.planted ? THREE.MathUtils.clamp((behind - 0.1 * h) / (0.2 * h), 0, 1) * 0.8 : 0.35 + 0.4 * air, 16, dt);
      const c = Math.cos(f.pitch), sn = Math.sin(f.pitch);
      if (f.planted) {
        const toe = J[`toe${s}`].copy(f.pos).addScaledVector(fwd, FOOT);
        f.ankle.copy(toe).addScaledVector(fwd, -FOOT * c).addScaledVector(UP, ANKLE + FOOT * sn);
        toe.y += 0.018 * h;
      } else {
        f.ankle.copy(f.pos);
        if (onFloor) f.ankle.y += ANKLE;
      }
      const pole = tmp.copy(fwd).addScaledVector(UP, 0.1);
      twoBone(hip, f.ankle, THIGH, SHIN, pole, J[`knee${s}`], J[`ankle${s}`]);
      if (!f.planted) J[`toe${s}`].copy(J[`ankle${s}`]).addScaledVector(fwd, FOOT * c).addScaledVector(UP, -FOOT * sn);
    }

    // brazos: contra la pierna del otro lado, más doblados corriendo; en el aire, abiertos
    const shoulderAxis = tmp2.copy(right).applyAxisAngle(UP, -twist * 1.3);
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', a = arm[i], other = feet[1 - i];
      const legAhead = THREE.MathUtils.clamp(tmp.subVectors(other.pos, body).dot(fwd) / Math.max(step * 0.5, 0.2 * h), -1, 1);
      const swingAmp = (THREE.MathUtils.lerp(0.35, 0.9, run) + 0.35 * THREE.MathUtils.smoothstep(speed, 6, 9) + 0.3 * heavy) * gait;
      a.swing = approach(a.swing, (legAhead * swingAmp * (1 - air) + air * 0.5 + 0.4 * low) * (1 - dashing) - 1.1 * dashing, 14 - 6 * heavy, dt);   // (LF2: pesado, los brazos van con retraso)
      a.out = approach(a.out, 0.1 + 0.2 * heavy * gait + air * 0.9 + crouch / h * 1.5, 10, dt);
      a.bend = approach(a.bend, THREE.MathUtils.lerp(0.25 + 0.25 * gait * (1 - 0.6 * heavy), 1.55, run * gait) * (1 - air) + air * 0.7, 10, dt);
      const sh = J[`shoulder${s}`].copy(J.chest).addScaledVector(shoulderAxis, -side(i) * SHOULDER_W).addScaledVector(UP, -0.025 * h);
      // brazo: hacia abajo, girado adelante `swing` y afuera `out`; antebrazo doblado hacia adelante `bend`
      const outAxis = tmp.copy(fwd).multiplyScalar(-side(i));
      const dirU = new THREE.Vector3(0, -1, 0).applyAxisAngle(outAxis, -a.out).applyAxisAngle(right, a.swing);
      J[`elbow${s}`].copy(sh).addScaledVector(dirU, UPPER);
      const dirF = dirU.clone().applyAxisAngle(right, a.bend);
      J[`hand${s}`].copy(J[`elbow${s}`]).addScaledVector(dirF, FORE);
    }

    athlete(dt, { flat, onFloor, vy: velocity.y ?? 0, pose, poseT, style, accel, high: body.y - groundAt(body.x, body.z), strong,
      idle: onFloor && flat < 0.15 && !pose && !gesture && !impact && !crouched && !brace && roll == null });
    tuck(roll, dt);
    for (const name in poseW) {
      // (poses lejos de la de andar: entrar más rápido que esto hacía saltar manos y pies)
      poseW[name] = approach(poseW[name], pose === name ? 1 : 0, pose === name ? 6 : 5, dt);
      if (poseW[name] > 0.001) posed(POSES[name](time), smooth(poseW[name]));
    }
    streamline(dt, flat, onFloor || !!pose);
    flail(dt, flat, velocity.y ?? 0, onFloor || !!pose || !!tether || !!gesture || rolling != null);
    hung(dt, tether, gesture, velocity, onFloor || !!pose || rolling != null);
    power(dt, tether || (gesture?.kind === 'pull' && hangW > 0.05) ? null : gesture);
    braced(dt, brace);
    layers(dt, cues);
    blows(dt, impact?.kind === 'dead' ? null : impact, velocity);
    react(impact?.kind === 'dead' ? null : reaction);
    collapse(impact, velocity);
    jolted(dt);
    keep(velocity);
    footIK(dt, onFloor && !pose && rolling == null && dashing < 0.5 && impact?.kind !== 'hurt' && !fallen);
    draw();
  }

  // --- los clips del atleta: pisan lo procedural según su peso ---
  const mix = new Float64Array(POSE_SIZE), target = new THREE.Vector3(), knee = new THREE.Vector3();
  const IDX = Object.fromEntries(JOINTS.map((n, i) => [n, i * 3]));
  let onGoal = 1, airGoal = 0, onW = 1, airW = 0, vaultW = 0, cycle = 0, idleT = 0, pace = 0, airU = 0, airClip = 'jump', leapAt = 0, vaultU = 0, move = 0, r = 0, sp = 0;
  // el pie que apoya se clava en el mundo mientras el clip lo lleva hacia atrás: así no patina a ninguna velocidad
  const plant = [0, 1].map(() => ({ locked: false, anchor: new THREE.Vector3(), off: new THREE.Vector3(), rel: 0, heel: 0, tip: 0, drop: 0 }));
  function lockFeet(dt) {
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', p = plant[i], hip = J[`hip${s}`], k = J[`knee${s}`], a = J[`ankle${s}`], toe = J[`toe${s}`];
      const rel = tmp.subVectors(toe, body).dot(fwd), backward = rel - p.rel < 0.002;
      p.rel = rel;
      const ground = groundAt(toe.x, toe.z);
      const contact = onW > 0.9 && toe.y - ground < (p.locked ? 0.06 : 0.04) * h && (backward || pace < 0.2);
      if (p.locked && (!contact || Math.hypot(p.anchor.x - toe.x, p.anchor.z - toe.z) > 0.2 * h)) p.locked = false;
      else if (!p.locked && contact && !p.round) { p.locked = true; p.yaw = heading; p.anchor.copy(toe).add(p.off); }
      // F34: turned where he stands, each foot steps round to its place, one and then the other (they stayed crossed)
      const twisted = p.locked ? Math.abs(Math.atan2(Math.sin(heading - p.yaw), Math.cos(heading - p.yaw))) : 0;
      if (twisted > 1.1 || (twisted > 0.45 && !plant.some((o) => o.round))) { p.locked = false; p.round = true; }
      if (p.round && (Math.hypot(p.off.x, p.off.z) < 0.015 || !contact)) p.round = false;
      if (p.locked) {
        p.off.x = p.anchor.x - toe.x; p.off.z = p.anchor.z - toe.z;
        p.off.y = approach(p.off.y, ground + 0.018 * h - toe.y, 16, dt);
      } else {
        const y = p.off.y;
        p.off.multiplyScalar(Math.exp(-9 * dt));
        if (p.round) p.off.y = approach(y, Math.min(Math.hypot(p.off.x, p.off.z) * 0.35, 0.06), 14, dt);
      }
      if (p.off.lengthSq() < 1e-7) continue;
      const thigh = hip.distanceTo(k), shin = k.distanceTo(a);
      a.add(p.off); toe.add(p.off);
      target.copy(a);
      twoBone(hip, target, thigh, shin, knee.copy(fwd).addScaledVector(UP, 0.1), k, a);
    }
  }
  let vaultClip = 'vault';
  // volando: qué clip toca según la velocidad y el alto (cada uno entra y sale con su resorte)
  const air1 = { rise: 0, fly: 0, soar: 0, freefall: 0, glide: 0 };
  let airT = 0;
  function flight(dt, flat, vy, high, onFloor) {
    airT += dt;
    const want = onFloor ? null : high > 6 && vy < -13 && -vy > flat ? 'freefall' : flat > 18 ? 'soar' : flat > 11.5 ? 'fly'
      : vy > 9 ? 'rise' : high > 3 && vy < -6 ? 'glide' : null;
    let sum = 0;
    for (const n in air1) { air1[n] = approach(air1[n], n === want ? 1 : 0, onFloor ? 14 : 4.5, dt); sum += air1[n]; }
    return Math.max(sum, 1);
  }
  const swing = (n) => 0.5 - 0.5 * Math.cos((Math.PI * airT) / CLIPS[n].dur);   // ida y vuelta: sin salto al repetir

  // esperando: quieto un rato largo, mira alrededor y cambia de postura; si venía esprintando, primero recupera el aire
  const WAITS = ['wait1', 'wait2', 'wait3'];
  let stillT = 0, sprinted = 0, waitClip = null, waitT = 0, waitW = 0, waitGoal = 0, waits = 0, power1 = 0;
  function waiting(dt, idle, flat) {
    if (flat > 7) sprinted = Math.min(sprinted + dt, 12); else if (!idle) sprinted = Math.max(sprinted - dt * 0.5, 0);
    stillT = idle ? stillT + dt : 0;
    const tired = sprinted > 5 && stillT > 0.7;
    if (!waitClip && waitW < 0.01 && (tired || stillT > 7)) { waitClip = tired ? 'breath' : WAITS[waits++ % WAITS.length]; waitT = 0; }
    if (waitClip) {
      waitT += dt;
      if (!idle || waitT > CLIPS[waitClip].dur - 0.5) { if (waitClip === 'breath') sprinted = 0; stillT = idle ? 1 : 0; waitClip = null; } else waitLast = waitClip;
    }
    waitGoal = approach(waitGoal, waitClip ? 1 : 0, waitClip ? 3.5 : idle ? 3.5 : 10, dt);
    waitW = approach(waitW, waitGoal, waitClip ? 3.5 : idle ? 3.5 : 10, dt);
  }
  let waitLast = 'wait1';

  function athlete(dt, { flat, onFloor, vy, pose, poseT, style, accel, high, idle, strong }) {
    waiting(dt, idle, flat);
    power1 = approach(power1, strong ? 1 : 0, 4, dt);
    const free = !pose;   // (la voltereta va encima: debajo siguen los clips, y entrar y salir de ella mezcla con ellos)
    const upright = (1 - low) * (1 - dashing);
    // (dos resortes en cadena: la mezcla arranca de a poco; con uno solo, las manos y los pies pegaban un tirón)
    onGoal = approach(onGoal, free && onFloor ? upright : 0, 15, dt);
    onW = approach(onW, onGoal, 15, dt);
    // saltando en carrera, la zancada abierta del clip de correr (la pierna que iba adelante); parado, el clip de salto
    if (free && !onFloor && airW < 0.05) { airClip = flat > 3 ? 'run' : 'jump'; leapAt = Math.round(cycle * 2) / 2 - 0.18; airU = 0; }
    airGoal = approach(airGoal, free && !onFloor ? upright : 0, 15, dt);
    airW = approach(airW, airGoal, 15, dt);
    if (pose === 'vault') { vaultU = poseT; if (vaultW < 0.05) { vaultW = 0.05; vaultClip = style; } }
    vaultW = approach(vaultW, pose === 'vault' ? 1 : 0, pose === 'vault' ? 18 : 9, dt);
    airU = approach(airU, THREE.MathUtils.clamp((5 - vy) / 10, 0, 1), 12, dt);
    pace = approach(pace, flat, 10, dt);
    idleT += dt;
    // caminar, correr y esprintar comparten la fase (0: pie izquierdo adelante); la zancada es la mezcla
    // (cada mezcla con su resorte: arrancando se pasa de quieto a correr en 0,3 s, y de golpe los pies saltaban)
    move = approach(move, THREE.MathUtils.smoothstep(pace, 0.1, 1.1), 5.5, dt);
    r = approach(r, THREE.MathUtils.smoothstep(pace, 1.9, 4), 6, dt);
    sp = approach(sp, THREE.MathUtils.smoothstep(pace, 6.3, 8.8), 6, dt);
    const gaits = [['walk', 1 - r], ['run', r * (1 - sp)], ['sprint', r * sp * (1 - power1)], ['psprint', r * sp * power1]];
    const stride = gaits.reduce((a, [n, w]) => a + CLIPS[n].stride * w, 0) * h;
    if (onFloor) cycle = (cycle + (dt * flat) / stride) % 1;
    const total = onW + airW + vaultW;
    if (total < 0.002) return;
    mix.fill(0);
    if (onW > 0) {
      addSample('idle', idleT / CLIPS.idle.dur, (onW * (1 - move) * (1 - waitW)) / total, mix);
      if (waitW > 0.001) addSample(waitLast, Math.min(waitT / CLIPS[waitLast].dur, 1), (onW * (1 - move) * waitW) / total, mix);
      for (const [n, w] of gaits) if (w > 0) addSample(n, cycle, (onW * move * w) / total, mix);
    }
    const norm = flight(dt, flat, vy, high, onFloor || !!pose);
    let flown = 0;
    for (const n in air1) if (air1[n] > 0.001) { const w = air1[n] / norm; flown += w; if (airW > 0) addSample(n, swing(n), (airW * w) / total, mix); }
    if (airW > 0) addSample(airClip, airClip === 'run' ? leapAt + airU * 0.14 : airU, (airW * Math.max(1 - flown, 0)) / total, mix);
    // (la valla baja es una zancada abierta del clip de correr)
    if (vaultW > 0) addSample(vaultClip === 'hurdle' ? 'run' : vaultClip, vaultClip === 'hurdle' ? 0.82 + 0.2 * vaultU : vaultU, vaultW / total, mix);
    const w = Math.min(total, 1);
    for (const name of JOINTS) {
      const k = IDX[name];
      target.copy(body).addScaledVector(fwd, mix[k] * h).addScaledVector(UP, mix[k + 1] * h).addScaledVector(right, mix[k + 2] * h);
      J[name].lerp(target, w);
    }
    // el peso: la caída agacha la cadera (con las rodillas resueltas de nuevo) y acelerar o frenar inclina el torso
    const squat = Math.max(crouch, 0) * onW, tip = THREE.MathUtils.clamp(accel, -8, 8) * 0.012 * onW;
    const upper = ['chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'];
    if (Math.abs(tip) > 0.002) for (const n of upper) J[n].sub(J.pelvis).applyAxisAngle(right, -tip).add(J.pelvis);
    if (squat > 0.003) for (const n of ['pelvis', 'hipL', 'hipR', ...upper]) J[n].y -= squat;
    if (squat > 0.003) for (let i = 0; i < 2; i++) {   // las rodillas, resueltas de nuevo con la cadera más baja
      const s = i ? 'R' : 'L', hip = J[`hip${s}`], k = J[`knee${s}`], a = J[`ankle${s}`];
      const thigh = (THIGH + hip.distanceTo(k)) / 2, shin = (SHIN + k.distanceTo(a)) / 2;
      target.copy(a);
      twoBone(hip, target, thigh, shin, knee.copy(fwd).addScaledVector(UP, 0.1), k, a);
    }
    if (Math.abs(bank) > 0.002) for (const name of JOINTS) J[name].sub(body).applyAxisAngle(fwd, -bank * onW).add(body);
  }

  /** Pone en `out` (posiciones del mundo) la pose horneada `name` en `u`, con el frente `front` y el costado `side1`. */
  const one = new Float64Array(POSE_SIZE);
  function baked(name, u) { one.fill(0); addSample(name, u, 1, one); return one; }

  // --- volando en horizontal a toda velocidad: piernas juntas y brazos pegados al cuerpo, para cortar el aire ---
  let sleekGoal = 0, sleek = 0;
  const axis = new THREE.Vector3(), want1 = new THREE.Vector3(), side2 = new THREE.Vector3();
  function streamline(dt, flat, grounded) {
    sleekGoal = approach(sleekGoal, grounded ? 0 : THREE.MathUtils.smoothstep(flat, 12, 18) * (air1.fly + air1.soar > 0.4 ? 1 : 0), 5, dt);
    sleek = approach(sleek, sleekGoal, grounded ? 14 : 5, dt);
    if (sleek < 0.002) return;
    axis.subVectors(J.neck, J.pelvis).normalize();
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', sd = -side(i);
      const sh = J[`shoulder${s}`], hip = J[`hip${s}`], elbow = want1.copy(sh).addScaledVector(axis, -UPPER * 0.98).addScaledVector(right, sd * 0.025 * h);
      J[`elbow${s}`].lerp(elbow, sleek);
      J[`hand${s}`].lerp(side2.copy(elbow).addScaledVector(axis, -FORE * 0.98).addScaledVector(right, -sd * 0.01 * h), sleek);
      const knee1 = want1.copy(hip).addScaledVector(axis, -THIGH).addScaledVector(right, -sd * 0.03 * h);
      J[`knee${s}`].lerp(knee1, sleek);
      const ankle = side2.copy(knee1).addScaledVector(axis, -SHIN * 0.98).addScaledVector(UP, (i ? 0.035 : 0.01) * h);
      J[`ankle${s}`].lerp(ankle, sleek);
      J[`toe${s}`].lerp(want1.copy(ankle).addScaledVector(axis, -FOOT), sleek);
    }
  }

  // --- colgado del metal en el aire (balanceo, tirar, empujar): el cuerpo ENTERO se orienta con la fuerza, y las piernas
  // siguen al torso con atraso (la inercia) ---
  const LEGS = ['kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR'];
  const bodyAxis = new THREE.Vector3(0, 1, 0), legAxis = new THREE.Vector3(0, 1, 0), goalAxis = new THREE.Vector3();
  const head1 = new THREE.Vector3(), pivot1 = new THREE.Vector3(), from1 = new THREE.Vector3(), turnQ = new THREE.Quaternion(), lagQ = new THREE.Quaternion();
  const posed1 = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Vector3()]));
  let hangGoal = 0, hangW = 0, hangClip = 'swing', phaseU = 0.4;
  function hung(dt, tether, gesture, velocity, grounded) {
    const anchor = tether ?? (gesture?.kind === 'push' || gesture?.kind === 'pull' ? gesture.at : null), on = !!anchor && !grounded;
    pivot1.copy(body).addScaledVector(UP, 0.66 * h);
    if (on) {
      const pushing = !tether && gesture.kind === 'push';
      goalAxis.subVectors(anchor, pivot1).normalize();
      if (pushing) { goalAxis.negate(); goalAxis.y = Math.max(goalAxis.y, 0.35); goalAxis.normalize(); }
      hangClip = pushing ? 'rise' : 'swing';
      // la fase del péndulo: detrás del ancla las piernas van atrás; pasándola, se lanzan adelante
      const sp1 = Math.hypot(velocity.x, velocity.z);
      const along = sp1 > 1 ? ((pivot1.x - anchor.x) * velocity.x + (pivot1.z - anchor.z) * velocity.z) / sp1 : 0;
      phaseU = approach(phaseU, pushing ? 0.5 : !tether ? 0.2 : THREE.MathUtils.clamp(0.45 + Math.atan2(along, Math.max(anchor.y - pivot1.y, 1)) * 0.6, 0, 1), 8, dt);
      if (hangW < 0.02) { bodyAxis.copy(UP); legAxis.copy(UP); }
      bodyAxis.lerp(goalAxis, 1 - Math.exp(-9 * dt)).normalize();
      legAxis.lerp(bodyAxis, 1 - Math.exp(-4.5 * dt)).normalize();
    }
    hangGoal = approach(hangGoal, on ? 1 : 0, on ? 9 : 7, dt);
    hangW = approach(hangW, hangGoal, grounded ? 18 : 9, dt);
    if (hangW < 0.002) return;
    const q = baked(hangClip, phaseU);
    for (const name of JOINTS) {
      const k = IDX[name];
      posed1[name].copy(body).addScaledVector(fwd, q[k] * h).addScaledVector(UP, q[k + 1] * h).addScaledVector(right, q[k + 2] * h);
    }
    // el eje del clip (de la cadera a las manos, o al cuello si empuja) se lleva al de la fuerza, girando sobre el pecho
    if (hangClip === 'swing') head1.copy(posed1.handL).add(posed1.handR).multiplyScalar(0.5); else head1.copy(posed1.neck);
    turnQ.setFromUnitVectors(head1.sub(posed1.pelvis).normalize(), bodyAxis);
    lagQ.setFromUnitVectors(bodyAxis, legAxis);
    from1.copy(posed1.chest);
    for (const name of JOINTS) posed1[name].sub(from1).applyQuaternion(turnQ).add(pivot1);
    for (const name of LEGS) {
      const hip = posed1[name.endsWith('L') ? 'hipL' : 'hipR'];
      posed1[name].sub(hip).applyQuaternion(lagQ).add(hip);
    }
    for (const name of JOINTS) J[name].lerp(posed1[name], hangW);
  }

  // --- cayendo de muy alto: pierde el equilibrio, bracea y patalea mientras se va yendo de boca ---
  let flailGoal = 0, flailW = 0, flailT = 0;
  const up1 = new THREE.Vector3(), front1 = new THREE.Vector3(), bone = new THREE.Vector3(), wild = new THREE.Vector3();
  function flail(dt, flat, vy, off) {
    const falling = !off && vy < -13 && -vy > flat * 0.8 && body.y - groundAt(body.x, body.z) > 3;
    if (falling) flailT += dt; else if (off || vy > -9) flailT = 0;
    flailGoal = approach(flailGoal, falling && flailT > 0.25 ? 1 : 0, falling ? 5 : 10, dt);
    flailW = approach(flailW, flailGoal, falling ? 7 : 12, dt);
    if (flailW < 0.002) return;
    const pitch = Math.min(0.15 + flailT * 0.9, 1.35);   // cada vez más de boca
    up1.copy(UP).applyAxisAngle(right, -pitch); front1.copy(fwd).applyAxisAngle(right, -pitch);
    const to = (name, from, dir, len, sideW = 0) => {
      bone.copy(dir).addScaledVector(right, sideW).normalize();
      wild.copy(from).addScaledVector(bone, len);
      J[name].lerp(wild, flailW);
    };
    J.pelvis.lerp(wild.copy(body).addScaledVector(UP, 0.55 * h), flailW);
    to('chest', J.pelvis, up1, SPINE); to('neck', J.chest, up1, NECK); to('head', J.neck, up1, HEAD * 1.1);
    const d1 = new THREE.Vector3();
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', sd = -side(i), spin = flailT * 11 + i * Math.PI, kick = Math.sin(flailT * 8.5 + i * Math.PI);
      J[`hip${s}`].lerp(wild.copy(J.pelvis).addScaledVector(right, sd * HIP_W), flailW);
      J[`shoulder${s}`].lerp(wild.copy(J.chest).addScaledVector(right, sd * SHOULDER_W), flailW);
      d1.copy(up1).multiplyScalar(Math.cos(spin)).addScaledVector(front1, Math.sin(spin));
      to(`elbow${s}`, J[`shoulder${s}`], d1, UPPER, sd * 0.55);
      d1.copy(up1).multiplyScalar(Math.cos(spin + 0.9)).addScaledVector(front1, Math.sin(spin + 0.9));
      to(`hand${s}`, J[`elbow${s}`], d1, FORE, sd * 0.35);
      d1.copy(up1).negate().applyAxisAngle(right, 0.75 * kick);
      to(`knee${s}`, J[`hip${s}`], d1, THIGH, sd * 0.2);
      d1.applyAxisAngle(right, -(0.55 + 0.5 * Math.abs(Math.cos(flailT * 8.5 + i * Math.PI))));
      to(`ankle${s}`, J[`knee${s}`], d1, SHIN, sd * 0.08);
      to(`toe${s}`, J[`ankle${s}`], front1, FOOT);
    }
  }

  // --- los golpes: aterrizar a lo grande, chocar y quedar tirado (encima de todo) ---
  // Herido es un ragdoll desde la pose y la velocidad que traía; a mitad se funde con el clip de levantarse que corresponde
  // a cómo quedó (de boca o de espaldas), girado hacia donde cayó el cuerpo.
  const doll = createRagdoll({ names: JOINTS, groundAt, cast });
  const lastPose = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Vector3()])), lastVel = new THREE.Vector3();
  let blowGoal = 0, blowW = 0, blowKind = 'epic', blowT = 0, hurting = false, rise = null, riseYaw = 0;
  const at1 = new THREE.Vector3(), spin1 = new THREE.Vector3(), push1 = new THREE.Vector3();
  function keep(velocity) {
    for (const n of JOINTS) lastPose[n].copy(J[n]);
    lastVel.set(velocity.x, velocity.y ?? 0, velocity.z);
  }
  function startDoll(v) {
    if (v) lastVel.set(v.x, v.y ?? 0, v.z);   // (the blow's own velocity: last frame's is from before it landed)
    const flat = Math.hypot(lastVel.x, lastVel.z), fell = -lastVel.y > flat * 0.7;
    if (fell) { push1.copy(lastVel).multiplyScalar(0.6).addScaledVector(fwd, 2.5); push1.y = -5; spin1.copy(right).multiplyScalar(-3.5); }
    else if (lastVel.x * fwd.x + lastVel.z * fwd.z > 0.5) {   // F29: shoved from behind, he pitches forward onto his face
      push1.copy(lastVel).multiplyScalar(0.3); push1.y = 1.5; spin1.copy(right).multiplyScalar(-3.5);
    } else { push1.copy(lastVel).multiplyScalar(-0.2); push1.y = 2.5; spin1.copy(right).multiplyScalar(3); }   // rebota y cae de espaldas
    doll.start(lastPose, push1, spin1);
    rise = null;
  }
  function blows(dt, impact, velocity) {
    const isHurt = impact?.kind === 'hurt';
    if (isHurt && (!hurting || impact.t < blowT)) startDoll(velocity);
    hurting = isHurt;
    if (impact) { blowKind = impact.kind; blowT = impact.t; }
    blowGoal = approach(blowGoal, impact ? impact.w ?? 1 : 0, impact ? 18 : 9, dt);
    blowW = approach(blowW, blowGoal, impact ? 18 : 9, dt);
    if (blowKind === 'hurt' && blowT < 0.56 && isHurt) doll.step(dt, body);
    if (blowW < 0.002) return;
    mix.fill(0);
    let up = 1, yaw = 0;
    if (blowKind === 'hurt') {
      up = THREE.MathUtils.smoothstep(blowT, 0.47, 0.6);
      if (!rise && blowT >= 0.47) {
        rise = doll.faceDown() ? 'prone' : 'arise';
        const dx = doll.at.neck.x - doll.at.pelvis.x, dz = doll.at.neck.z - doll.at.pelvis.z;
        const lies = Math.atan2(dx * right.x + dz * right.z, dx * fwd.x + dz * fwd.z);   // hacia dónde quedó la cabeza
        riseYaw = lies - (rise === 'prone' ? 0 : Math.PI);
        riseYaw = Math.atan2(Math.sin(riseYaw), Math.cos(riseYaw));
      }
      if (up > 0) addSample(rise, (blowT - 0.52) / 0.48, 1, mix);
      yaw = riseYaw * (1 - THREE.MathUtils.smoothstep(blowT, 0.65, 0.95));
    } else addSample(blowKind === 'epic' ? 'land' : 'hit', blowT, 1, mix);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const name of JOINTS) {
      const k = IDX[name], f = mix[k] * c - mix[k + 2] * sn, r = mix[k] * sn + mix[k + 2] * c;
      at1.copy(body).addScaledVector(fwd, f * h).addScaledVector(UP, mix[k + 1] * h).addScaledVector(right, r * h);
      if (up < 1) at1.lerp(doll.at[name], 1 - up);
      J[name].lerp(at1, blowW);
    }
  }

  // --- F32: a coin's flinch: the upper body snaps away from the hit and comes back, over whatever he is doing ---
  const JOLT_PARTS = ['chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'];
  const joltAxis = new THREE.Vector3(), joltR = new THREE.Vector3();
  let joltT = Infinity, joltAmt = 0, joltDur = 0.18;
  function jolted(dt) {
    if (joltT >= joltDur) return;
    joltT += dt;
    const k = Math.min(joltT / joltDur, 1), a = joltAmt * (k < 0.2 ? k / 0.2 : (1 - (k - 0.2) / 0.8) ** 2);   // a snap, eased back
    for (const n of JOLT_PARTS) J[n].sub(J.pelvis).applyAxisAngle(joltAxis, a).add(J.pelvis);
    J.head.sub(J.neck).applyAxisAngle(joltAxis, a).add(J.neck);   // (the head goes a little further)
  }

  // --- F32: dead: the knees give, then he topples over his feet the way the blow sent him, stiff, onto the floor, and
  // lies still (no ragdoll). impact { kind: 'dead', t: seconds since } ---
  const DEAD = { BUCKLE: 0.18, DROP: 0.16, FALL: 0.55, LIE: 1.48 };
  let fallen = null;
  const fallOff = new THREE.Vector3(), fallAt = new THREE.Vector3();
  function collapse(impact, velocity) {
    if (impact?.kind !== 'dead') { fallen = null; return; }
    if (!fallen) {
      const v = fallAt.set(velocity.x, 0, velocity.z);
      if (v.lengthSq() < 0.09) v.copy(fwd).negate();   // (no push: he goes over backwards)
      const dir = v.normalize().clone(), floor = Math.min(J.ankleL.y, J.ankleR.y) - ANKLE;
      fallen = { dir, axis: new THREE.Vector3().crossVectors(UP, dir).normalize(), floor, front: fwd.clone(), rel: {} };
      for (const n of JOINTS) fallen.rel[n] = J[n].clone().sub(fallAt.set(body.x, floor, body.z));
    }
    const t = impact.t, b = THREE.MathUtils.smoothstep(t, 0, DEAD.BUCKLE), k = Math.min(Math.max((t - 0.05) / DEAD.FALL, 0), 1);
    const angle = DEAD.LIE * k * k;   // falls like a weight: slow off the feet, fast onto the floor
    fallAt.set(body.x, fallen.floor, body.z);
    let low = Infinity;
    for (const n of JOINTS) {
      const r = fallOff.copy(fallen.rel[n]);
      if (!/^(ankle|toe)/.test(n)) r.y *= 1 - DEAD.DROP * b;   // the knees give a little first
      if (/^knee/.test(n)) r.addScaledVector(fallen.front, 0.05 * h * b);
      r.applyAxisAngle(fallen.axis, angle);
      J[n].copy(fallAt).add(r);
      low = Math.min(low, J[n].y);
    }
    const lift = fallen.floor + 0.03 * h - low;   // (nothing through the floor)
    if (lift > 0) for (const n of JOINTS) J[n].y += lift;
  }

  // --- F29: a reaction (reactions.js), a hand-made full-body pose built from its angles: over everything but the legs,
  // which are solved again from the moved hips so they keep their lengths (footIK then plants them) ---
  const qT = new THREE.Quaternion(), qH = new THREE.Quaternion(), qHd = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const pelvisT = new THREE.Vector3(), dPelvis = new THREE.Vector3(), rv = new THREE.Vector3(), rv2 = new THREE.Vector3(), rAxis = new THREE.Vector3();
  const reactAt = Object.fromEntries(['pelvis', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR']
    .map((n) => [n, new THREE.Vector3()]));
  const oldAnkle = new THREE.Vector3(), spearDir = new THREE.Vector3(), spearMid = new THREE.Vector3(), fistF = new THREE.Vector3(), fistR = new THREE.Vector3(), fistAt = new THREE.Vector3(), fistE = new THREE.Vector3(), fistH = new THREE.Vector3();
  const fistPole = { L: new THREE.Vector3(), R: new THREE.Vector3() }, wasE = new THREE.Vector3(), wasH = new THREE.Vector3();
  let grip = null;
  /** Rotation for [pitch, roll, yaw] in his frame: roll, then pitch, then yaw (pitch > 0 forward, roll > 0 to his right). */
  function frame(q, [pitch, roll, yaw]) {
    q.setFromAxisAngle(UP, -yaw).multiply(qa.setFromAxisAngle(right, -pitch)).multiply(qb.setFromAxisAngle(fwd, roll));
    return q;
  }
  // F32: the guard (a reaction with fists) rides the torso as locomotion posed it (lean, twist, bob): its angles go on
  // top of that chest instead of an upright one, so turning, running or jumping never twists it against the arms.
  // `guardLayer`: its trunk and head turns in the upright frame (right, up, ahead), for the skin to add to her spine
  const qBase = new THREE.Quaternion(), qB0 = new THREE.Quaternion(), qF = new THREE.Quaternion(), qY = new THREE.Quaternion(), mB = new THREE.Matrix4();
  const up0 = new THREE.Vector3(), right0 = new THREE.Vector3(), fwd0 = new THREE.Vector3(), upB = new THREE.Vector3();
  const guardLayer = { w: 0, trunk: new THREE.Quaternion(), head: new THREE.Quaternion() };
  function react(r) {
    grip = null;
    guardLayer.w = 0;
    const R = r && (REACTIONS[r.name] ?? MOODS[r.name] ?? ATTACK_POSES[r.name]);
    if (!R) return;
    const w = r.w ?? weightAt(r.t, r.dur ?? R.dur, R.fade);
    if (w < 1e-3) return;
    const p = poseAt(R, r.t, r.mirror, time);
    if (r.amp < 1) for (const n in p) if (p[n] && REST[n]) p[n] = p[n].map((v, j) => REST[n][j] + (v - REST[n][j]) * r.amp);   // (LF2: un golpe que apenas lo mueve)
    qB0.setFromRotationMatrix(mB.makeBasis(right, UP, fwd0.crossVectors(right, UP)));
    if (p.fists) {
      up0.subVectors(J.neck, J.pelvis).normalize();
      right0.subVectors(J.shoulderR, J.shoulderL);
      right0.addScaledVector(up0, -right0.dot(up0)).normalize();
      qBase.setFromRotationMatrix(mB.makeBasis(right0, up0, fwd0.crossVectors(right0, up0))).multiply(qF.copy(qB0).invert());
      guardLayer.w = w;
      frame(qF, p.trunk);
      guardLayer.trunk.copy(qB0).invert().multiply(qF).multiply(qB0);
      guardLayer.head.copy(qB0).invert().multiply(qF).multiply(frame(qHd, p.head)).multiply(qB0);
    } else qBase.identity();
    upB.copy(UP).applyQuaternion(qBase);
    pelvisT.copy(J.pelvis).addScaledVector(fwd, p.pelvis[0] * h).addScaledVector(upB, p.pelvis[1] * h).addScaledVector(right, p.pelvis[2] * h);
    frame(qT, p.trunk).premultiply(qBase);
    reactAt.pelvis.copy(pelvisT);
    reactAt.chest.copy(pelvisT).addScaledVector(rv.copy(UP).applyQuaternion(qT), SPINE);
    reactAt.neck.copy(reactAt.chest).addScaledVector(rv, NECK);
    qH.copy(qT).multiply(frame(qHd, p.head));
    reactAt.head.copy(reactAt.neck).addScaledVector(rv.copy(UP).applyQuaternion(qH), HEAD * 1.1);
    for (const s of ['L', 'R']) {
      const sd = s === 'L' ? 1 : -1, [swing, out, bend] = p[`arm${s}`];
      const sh = reactAt[`shoulder${s}`].copy(reactAt.chest).addScaledVector(rv.copy(right).applyQuaternion(qT), -sd * SHOULDER_W)
        .addScaledVector(rv2.copy(UP).applyQuaternion(qT), -0.025 * h);
      // the upper arm: hanging, swung forward about his right, then out to its own side, then with the trunk
      qa.setFromAxisAngle(fwd, out * sd);
      rAxis.copy(right).applyQuaternion(qa).applyQuaternion(qT);
      rv.set(0, -1, 0).applyAxisAngle(right, swing).applyQuaternion(qa).applyQuaternion(qT);
      reactAt[`elbow${s}`].copy(sh).addScaledVector(rv, UPPER);
      reactAt[`hand${s}`].copy(reactAt[`elbow${s}`]).addScaledVector(rv.applyAxisAngle(rAxis, bend), FORE);
    }
    if (p.fists) {
      // F32: a high guard: the fists in front of the face (from the head, facing where the head faces, flat), elbows
      // dropped and apart over the ribs, shoulders a little up; wL/wR: how much each arm. Between the angles' arm and the
      // guard only the hand target and the elbow's side are blended, then solved (two-bone IK): the arm keeps its lengths
      const [f, u, gap, lead, wL, wR] = p.fists;
      qY.setFromAxisAngle(UP, -(p.trunk[2] + p.head[2])).premultiply(qBase);   // (where the face looks, in the chest's frame: the tuck does not tip the fists)
      fistF.copy(fwd).applyQuaternion(qY); fistR.copy(right).applyQuaternion(qY);
      for (const s of ['L', 'R']) {
        const sd = s === 'L' ? 1 : -1, wa = s === 'L' ? wL : wR;
        const sh = reactAt[`shoulder${s}`].addScaledVector(upB, 0.015 * h * wa), elbow = reactAt[`elbow${s}`], hand = reactAt[`hand${s}`];
        fistAt.copy(reactAt.head).addScaledVector(fistF, (f + (s === 'L' ? lead : 0)) * h).addScaledVector(upB, u * h).addScaledVector(fistR, -sd * gap / 2 * h);
        rv.copy(upB).negate().addScaledVector(fistR, -sd * 0.22).addScaledVector(fistF, 0.25).normalize();   // elbows down, a little out
        fistPole[s].subVectors(elbow, sh).normalize().lerp(rv, wa);
        twoBone(sh, hand.lerp(fistAt, wa), UPPER, FORE, fistPole[s], elbow, hand);
      }
    }
    if (p.spear) {
      // F28: both hands on the spear: the grips from the chest in his own frame, the arms reaching for them
      const [f, u, rr, pitch, yaw, gap] = p.spear;
      spearDir.copy(fwd).applyAxisAngle(right, -pitch).applyAxisAngle(UP, yaw);
      spearMid.copy(reactAt.chest).addScaledVector(fwd, f * h).addScaledVector(UP, u * h).addScaledVector(right, rr * h);
      for (const s of ['L', 'R']) {
        const hand = reactAt[`hand${s}`], sd = s === 'L' ? 1 : -1;
        hand.copy(spearMid).addScaledVector(spearDir, sd * gap / 2);
        rv.set(0, -1, 0).addScaledVector(right, -sd * 0.7);   // elbows down and out
        twoBone(reactAt[`shoulder${s}`], hand, UPPER, FORE, rv, reactAt[`elbow${s}`], hand);
      }
    }
    dPelvis.subVectors(pelvisT, J.pelvis).multiplyScalar(w);
    const armsFrom = p.fists && w < 1 && { L: [J.elbowL.clone(), J.handL.clone(), J.shoulderL.clone()], R: [J.elbowR.clone(), J.handR.clone(), J.shoulderR.clone()] };
    for (const n in reactAt) J[n].lerp(reactAt[n], w);
    if (armsFrom) {
      // F32: into and out of the guard the arms are not lerped joint by joint (they shrank and crossed): seen from the
      // shoulder, the hand swings from where it was to the guard's (directions slerped, reach lerped: an arc round the
      // shoulder, in front of the body) and the arm is solved to it with the guard's elbow pole, down and out
      for (const s of ['L', 'R']) {
        const [, h0, s0] = armsFrom[s], sh = J[`shoulder${s}`];
        wasH.subVectors(h0, s0); wasE.subVectors(reactAt[`hand${s}`], reactAt[`shoulder${s}`]);
        const reach = THREE.MathUtils.lerp(wasH.length(), wasE.length(), w);
        qa.setFromUnitVectors(wasH.normalize(), wasE.normalize());
        wasH.applyQuaternion(qb.identity().slerp(qa, w)).multiplyScalar(reach).add(sh);
        twoBone(sh, wasH, UPPER, FORE, fistPole[s], J[`elbow${s}`], J[`hand${s}`]);
      }
    }
    if (p.spear && w > 0.5) grip = spearDir;
    const kneel = p.kneel[0] * w;
    for (const s of ['L', 'R']) {
      J[`hip${s}`].add(dPelvis);
      oldAnkle.copy(J[`ankle${s}`]);
      twoBone(J[`hip${s}`], oldAnkle, THIGH, SHIN, rv.copy(fwd).addScaledVector(right, (s === 'L' ? -1 : 1) * 0.15), J[`knee${s}`], J[`ankle${s}`]);
      if (kneel > 0) {
        // on his knees: knee on the floor under the hip, shin lying back along it
        const floorY = Math.min(oldAnkle.y, J[`ankle${s}`].y) - ANKLE, knee = J[`knee${s}`], ankle = J[`ankle${s}`];
        rv.copy(J[`hip${s}`]).addScaledVector(fwd, 0.04 * h); rv.y = floorY + 0.03 * h;
        knee.lerp(rv, kneel);
        rv.copy(knee).addScaledVector(fwd, -SHIN); rv.y = floorY + ANKLE;
        ankle.lerp(rv, kneel);
      }
      J[`toe${s}`].add(rv.subVectors(J[`ankle${s}`], oldAnkle));
    }
  }

  // --- apoyado en una pared: las manos van a la pared, a la altura de los hombros ---
  let braceW = 0, braceGoal = 0;
  const braceAt = new THREE.Vector3(), braceN = new THREE.Vector3(0, 0, 1), palm = new THREE.Vector3(), elbowPole = new THREE.Vector3();
  function braced(dt, brace) {
    if (brace) { braceAt.copy(brace.point); braceN.copy(brace.normal); }
    braceGoal = approach(braceGoal, brace ? 1 : 0, 9, dt);
    braceW = approach(braceW, braceGoal, 9, dt);
    if (braceW < 0.002) return;
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', sd = -side(i), sh = J[`shoulder${s}`], elbow = J[`elbow${s}`], hand = J[`hand${s}`];
      // el punto de la pared frente a ese hombro, un poco abajo y afuera
      palm.copy(sh).addScaledVector(right, sd * 0.05 * h);
      palm.addScaledVector(braceN, -(palm.x - braceAt.x) * braceN.x - (palm.z - braceAt.z) * braceN.z + 0.03);
      palm.y -= (i ? 0.02 : 0.09) * h;
      elbowPole.set(0, -1, 0).addScaledVector(right, sd * 0.8);
      const e0 = elbow.clone(), h0 = hand.clone(), e1 = new THREE.Vector3(), h1 = new THREE.Vector3();
      twoBone(sh, palm, UPPER, FORE, elbowPole, e1, h1);
      elbow.copy(e0).lerp(e1, braceW); hand.copy(h0).lerp(h1, braceW);
    }
  }

  // --- clips enteros superpuestos (colgado del borde, resbalón, voltereta del rebote, frenada): cada uno entra y sale solo
  const layered = new Map();
  const lp = new THREE.Vector3(), lf = new THREE.Vector3(), lr = new THREE.Vector3(), shift = new THREE.Vector3();
  function layers(dt, cues) {
    for (const cue of cues) {
      let L = layered.get(cue.clip);
      if (!L) layered.set(cue.clip, L = { w: 0, goal: 0, t: 0, u: 0, on: null, dir: new THREE.Vector3(), ledge: null });
      L.on = cue;
    }
    for (const [name, L] of layered) {
      const cue = L.on; L.on = null;
      if (cue) {
        L.t += dt; L.u = cue.loop ? (L.t / CLIPS[name].dur) % 1 : cue.u;
        if (cue.dir) L.dir.copy(cue.dir);
        if (cue.ledge) L.ledge = { y: cue.ledge.top.y, wall: cue.ledge.wall, normal: cue.ledge.normal };
      }
      const rate = cue ? 16 : 11, want = cue ? cue.weight ?? 1 : 0;
      L.goal = approach(L.goal, want, rate, dt); L.w = approach(L.w, L.goal, rate, dt);
      if (!cue && L.w < 0.002) { layered.delete(name); continue; }
      const q = baked(name, L.u);
      lf.copy(L.dir.lengthSq() > 0 ? L.dir : L.ledge ? lf.copy(L.ledge.normal).negate() : fwd);
      lr.crossVectors(lf, UP).normalize();
      if (right.dot(lr) < 0 && L.dir.lengthSq() === 0) lr.negate();
      shift.set(0, 0, 0);
      if (L.ledge) {   // las manos, en el borde y contra la pared
        const hy = (q[IDX.handL + 1] + q[IDX.handR + 1]) * 0.5 * h, hf = (q[IDX.handL] + q[IDX.handR]) * 0.5 * h;
        const gap = (L.ledge.wall.x - body.x) * lf.x + (L.ledge.wall.z - body.z) * lf.z;
        shift.copy(lf).multiplyScalar(gap + 0.04 - hf); shift.y = L.ledge.y + 0.03 - body.y - hy;
      }
      for (const joint of JOINTS) {
        const k = IDX[joint];
        lp.copy(body).add(shift).addScaledVector(lf, q[k] * h).addScaledVector(UP, q[k + 1] * h).addScaledVector(right, q[k + 2] * h);
        J[joint].lerp(lp, L.w);
      }
    }
  }

  // --- los poderes: el torso y los brazos hacen el gesto, girados hacia el metal; las piernas siguen en lo suyo ---
  const ARMS = ['elbowL', 'elbowR', 'handL', 'handR'], TORSO = ['chest', 'neck', 'head', 'shoulderL', 'shoulderR', ...ARMS];
  let actGoal = 0, actW = 0, actKind = 'push', actU = 0, actYaw = 0, actPitch = 0;
  const held = new Float64Array(POSE_SIZE);
  let swap = 1;
  const at2 = new THREE.Vector3(), aimAt = new THREE.Vector3(), f1 = new THREE.Vector3(), r1 = new THREE.Vector3(), mid = new THREE.Vector3();
  function power(dt, gesture) {
    if (gesture) {
      const clip = gesture.clip ?? gesture.kind;
      if (clip !== actKind) { if (actW > 0.01) { held.set(baked(actKind, actU)); swap = 0; } actKind = clip; actU = gesture.u; }
      actU = approach(actU, gesture.u, 25, dt); aimAt.copy(gesture.at);
      const dx = aimAt.x - body.x, dz = aimAt.z - body.z;
      const turnTo = Math.atan2(dx * right.x + dz * right.z, dx * fwd.x + dz * fwd.z);
      actYaw = approach(actYaw, THREE.MathUtils.clamp(turnTo, -1.9, 1.9), 10, dt);
      actPitch = approach(actPitch, THREE.MathUtils.clamp(Math.atan2(aimAt.y - body.y - 0.75 * h, Math.hypot(dx, dz)), -1.2, 1.2), 10, dt);
    }
    actGoal = approach(actGoal, gesture ? 1 : 0, gesture ? 14 : 7, dt);
    actW = approach(actW, actGoal, gesture ? 14 : 7, dt);
    if (actW < 0.002) return;
    const c = Math.cos(actYaw), sn = Math.sin(actYaw);
    f1.copy(fwd).multiplyScalar(c).addScaledVector(right, sn);
    r1.copy(right).multiplyScalar(c).addScaledVector(fwd, -sn);
    const pose1 = baked(actKind, actU), P = IDX.pelvis;
    if (swap < 1) { swap = Math.min(swap + dt / 0.15, 1); for (let i = 0; i < POSE_SIZE; i++) pose1[i] = held[i] + (pose1[i] - held[i]) * swap; }   // (de una variante a otra, mezclando)
    mid.copy(J.pelvis).addScaledVector(UP, (pose1[IDX.neck + 1] - pose1[P + 1]) * h);
    for (const name of TORSO) {
      const k = IDX[name];
      at1.copy(J.pelvis).addScaledVector(f1, (pose1[k] - pose1[P]) * h).addScaledVector(UP, (pose1[k + 1] - pose1[P + 1]) * h)
        .addScaledVector(r1, (pose1[k + 2] - pose1[P + 2]) * h);
      const arm1 = ARMS.includes(name);
      if (arm1) at1.sub(mid).applyAxisAngle(r1, actPitch).add(mid);   // los brazos apuntan arriba o abajo
      if (hangW > 0.001) {   // en el aire el cuerpo ya está orientado: solo los brazos hacen el gesto, desde sus hombros
        if (!arm1) { J[name].lerp(at1, actW * (1 - hangW)); continue; }
        const sh = `shoulder${name.at(-1)}`, s0 = IDX[sh];
        at2.copy(f1).multiplyScalar((pose1[k] - pose1[s0]) * h).addScaledVector(UP, (pose1[k + 1] - pose1[s0 + 1]) * h)
          .addScaledVector(r1, (pose1[k + 2] - pose1[s0 + 2]) * h).applyAxisAngle(r1, actPitch).add(J[sh]);
        at1.lerp(at2, hangW);
      }
      J[name].lerp(at1, actW);
    }
  }

  // --- Foot IK (como el de UE5), sobre la pose final y con los pies en el piso: un rayo bajo el talón y otro bajo la punta de
  // cada pie, la cadera baja lo que necesite el pie más bajo, y cada pierna se resuelve de nuevo (dos huesos). Ningún pie
  // queda nunca bajo el piso, y el que apoya no flota.
  let ikW = 1, ikGoal = 1, sink = 0;
  const pole = new THREE.Vector3(), goal = new THREE.Vector3();
  const UPPER_BODY = ['pelvis', 'hipL', 'hipR', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'];
  function footIK(dt, grounded) {
    ikGoal = approach(ikGoal, grounded ? 1 : 0, 14, dt);
    ikW = approach(ikW, ikGoal, 14, dt);
    lockFeet(dt);
    if (ikW < 0.002) { sink = 0; return; }
    const TOE_H = 0.018 * h, reach = 0.35 * h;
    const legs = [0, 1].map((i) => {
      const s = i ? 'R' : 'L', hip = J[`hip${s}`], k = J[`knee${s}`], a = J[`ankle${s}`], toe = J[`toe${s}`], p = plant[i];
      // cuánto apoya (de 1 a 0 según lo que lo levanta el clip): sin saltos entre apoyar y no
      const planted = 1 - THREE.MathUtils.smoothstep(Math.min(toe.y - body.y - TOE_H, a.y - body.y - ANKLE), 0.02 * h, 0.07 * h);
      const rate = 12 + 12 * planted;   // (en el filo de un escalón el piso cambia de golpe: se sigue con un resorte)
      p.heel = approach(p.heel, THREE.MathUtils.clamp(groundAt(a.x, a.z) - body.y, -reach, reach), rate, dt);
      p.tip = approach(p.tip, THREE.MathUtils.clamp(groundAt(toe.x, toe.z) - body.y, -reach, reach), rate, dt);
      return { hip, k, a, toe, p, planted, thigh: hip.distanceTo(k), shin: k.distanceTo(a) };
    });
    // la cadera: baja hasta que el pie del piso más bajo llegue
    sink = approach(sink, Math.max(Math.min(0, legs[0].p.heel, legs[1].p.heel), -0.25 * h), 9, dt);
    for (const n of UPPER_BODY) J[n].y += sink * ikW;
    for (const { hip, k, a, toe, p, planted, thigh, shin } of legs) {
      goal.copy(a); goal.y += p.heel * ikW;
      toe.y += p.tip * ikW;
      // nunca hundido
      // el que apoya no flota: baja hasta que la punta o el talón toquen
      const gap = Math.min(toe.y - groundAt(toe.x, toe.z) - TOE_H, goal.y - groundAt(goal.x, goal.z) - ANKLE);
      p.drop = approach(p.drop, Math.max(gap, 0) * planted, 12, dt);
      const fall = Math.min(p.drop, Math.max(gap, 0)) * ikW;
      goal.y -= fall; toe.y -= fall;
      // y nunca hundido: si el talón o la punta quedan bajo el piso (aun después de resolver la pierna), sube el pie
      for (let pass = 0; pass < 2; pass++) {
        const under = Math.max(groundAt(goal.x, goal.z) + ANKLE * 0.85 - goal.y, groundAt(toe.x, toe.z) + TOE_H - toe.y, 0) * ikW;
        goal.y += under; toe.y += under;
        twoBone(hip, goal, thigh, shin, pole.copy(fwd).addScaledVector(UP, 0.1), k, a);
        tmp.subVectors(a, goal); toe.add(tmp); goal.copy(a);   // (si la pierna no llega, el pie va entero con el tobillo)
      }
    }
  }

  /** La voltereta: el ovillo girando alrededor de su centro, mezclado con la pose de andar al entrar y al salir. */
  const tc = new THREE.Vector3(), tv = new THREE.Vector3();
  let tuckW = 0, turn = 0;
  function tuck(roll, dt) {
    // cortada a mitad (saltó, se colgó), la voltereta se suelta con un resorte desde donde iba, sin seguir girando
    if (roll != null) {
      const w = smooth(THREE.MathUtils.clamp(roll / 0.2, 0, 1)) * (1 - smooth(THREE.MathUtils.clamp((roll - 0.75) / 0.25, 0, 1)));
      tuckW = Math.abs(w - tuckW) > 0.3 ? approach(tuckW, w, 14, dt) : w;
      turn = smooth(THREE.MathUtils.clamp((roll - 0.1) / 0.75, 0, 1)) * Math.PI * 2;
    } else {
      tuckW = approach(tuckW, 0, 9, dt);
      turn = approach(turn, Math.round(turn / (Math.PI * 2)) * Math.PI * 2, 9, dt);   // (cortada, termina de dar la vuelta)
    }
    rolling = roll ?? (tuckW > 0.5 ? 1 : null);
    if (tuckW < 0.001) return;
    const w = tuckW;
    tc.copy(body).addScaledVector(UP, TUCK_R * h);
    const put = (name, [f, u], sideW = 0) => {
      tv.copy(fwd).multiplyScalar(f * h).addScaledVector(UP, u * h).applyAxisAngle(right, -turn).addScaledVector(right, sideW).add(tc);
      J[name].lerp(tv, w);
    };
    put('pelvis', TUCK.pelvis); put('chest', TUCK.chest); put('neck', TUCK.neck); put('head', TUCK.head);
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', sd = -side(i);
      put(`hip${s}`, TUCK.pelvis, sd * HIP_W);
      put(`knee${s}`, TUCK.knee, sd * 0.06 * h);
      put(`ankle${s}`, TUCK.ankle, sd * 0.05 * h);
      put(`toe${s}`, TUCK.toe, sd * 0.05 * h);
      put(`shoulder${s}`, TUCK.chest, sd * SHOULDER_W);
      put(`elbow${s}`, TUCK.elbow, sd * 0.13 * h);
      put(`hand${s}`, TUCK.hand, sd * 0.08 * h);
    }
  }

  /** Lleva las articulaciones hacia una pose de POSES (`w` de 0 a 1); las de L/R que faltan salen de su par. */
  function posed(pose, w) {
    const put = (name, [f, u], sideW = 0) => {
      tv.copy(body).addScaledVector(fwd, f * h).addScaledVector(UP, u * h).addScaledVector(right, sideW);
      J[name].lerp(tv, w);
    };
    for (const name of ['pelvis', 'chest', 'neck', 'head']) put(name, pose[name]);
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', sd = -side(i);
      put(`hip${s}`, pose.pelvis, sd * HIP_W);
      put(`shoulder${s}`, pose.chest, sd * SHOULDER_W);
      for (const [j, wide] of [['knee', 0.06], ['ankle', 0.055], ['toe', 0.055], ['elbow', 0.13], ['hand', 0.1]]) put(`${j}${s}`, pose[`${j}${s}`], sd * wide * h);
    }
  }

  function draw() {
    SEGMENTS.forEach(([a, b, r], k) => {
      tmp.subVectors(J[b], J[a]);
      const len = tmp.length();
      q.setFromUnitVectors(UP, tmp.divideScalar(len || 1));
      m4.compose(tmp2.addVectors(J[a], J[b]).multiplyScalar(0.5), q, new THREE.Vector3(r * h, len, r * h));
      sticks.setMatrixAt(k, m4);
    });
    BALLS.forEach(([n, r], k) => {
      m4.compose(J[n], q.identity(), new THREE.Vector3(r * h, r * h, r * h));
      balls.setMatrixAt(k, m4);
    });
    sticks.instanceMatrix.needsUpdate = balls.instanceMatrix.needsUpdate = true;
  }

  return {
    object,
    /** F32: the body's own material (sticks and balls), for the white flash of a blow. */
    material,
    joints: J,
    /** F32: the guard's trunk and head turns over locomotion ({ w, trunk, head }, upright frame), for the skin. */
    guardLayer,
    feet,   // (para medir)
    /** Where the body faces now (F29: a reaction is picked against the body you see, not the AI's heading). */
    forward: fwd,
    /** F28: the spear's direction while a pose holds it in both hands (hands: joints.handR behind, handL ahead), or null. */
    get grip() { return grip; },
    get phase() { return phase; },
    ankle: ANKLE,
    toe: 0.018 * h,   // la punta (su articulación) sobre el piso
    update,
    /** F32: a flinch the way `dir` goes (a coin), `angle` rad at most, over `dur` s; it changes nothing but the pose. */
    jolt(dir, angle, dur = 0.18, twist = 0) {   // twist -1..1: it hit on that side, the shoulders turn with it
      joltAxis.crossVectors(UP, joltR.set(dir.x, 0, dir.z));
      if (joltAxis.lengthSq() < 1e-6) return;
      joltAxis.normalize().addScaledVector(UP, twist).normalize(); joltAmt = angle; joltDur = dur; joltT = 0;
    },
    /** En qué anda (para medir): quieto, caminar, correr o aire. */
    get state() {
      const p = Object.keys(poseW).find((k) => poseW[k] > 0.5);
      if (p) return { slide: 'deslizarse', swim: 'nadar', hang: 'colgado', vault: 'saltar', climb: 'trepar' }[p];
      return rolling != null ? 'rodar' : dashing > 0.5 ? 'dash' : air > 0.5 ? 'aire' : low > 0.5 ? 'agachado'
        : speed < 0.25 ? 'quieto' : run > 0.5 ? 'correr' : 'caminar';
    },
  };
}
