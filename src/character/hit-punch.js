// F32: the punch of every blow that lands on an NPC, from one source (NPC_EVENTS 'hit', emitted by npc.takeHit, so fists,
// coins, the Steel Lance, steel and pewter skills and whatever else goes through it): on the impact frame he flashes
// white, it sounds (the F12 impact by source), chips of ash and dust burst out the way the blow goes, a melee hit bounces
// you back a little, and the camera kicks (F30's kick, it follows Temblor de cámara) while the whole game freezes a few
// frames. All of it scales with the blow. A blocked one reads as its own thing (clash): no flash (that means damage),
// bright metal sparks at the contact, a clang over the muffled punch, a short freeze, and your blow is thrown back (more
// than a landed one bounces you); his 'blocked' reaction (reactions.js) shows him braced and driven back. Your own block
// or parry (melee.js events) clashes the same way. With no life left he falls, lies a moment, swells and pops
// (npc.js, POP) into a burst with its sound; the loot and the experience go out as before (onDefeat, in takeHit).
// A coin is its own thing (COIN): a metal slug that smacks through, not a punch. A shorter flash, a star where it went
// in, a few sparks at the entry and a spray of chips out the far side along its flight, the coin itself flicking off
// (coins.js, RICOCHET), a flinch that is only a pose (stickman jolt; L51: a coin never staggers nor knocks down), no
// camera kick, a tiny freeze and a hit marker (target-hud) on the first coin of a throw or Burst, which share one budget
// of bits. The Steel Lance (SPEAR) is the big version, and keeps the real knockback, kick and freeze of a k 1 blow.
// Provisional VFX (Gabi can replace them): flash on the body's own material, pooled InstancedMeshes (chips, sparks), star sprites.
//   const hitPunch = createHitPunch({ scene, clock, player, events: NPC_EVENTS, sfx, hud: targetHud });  cada cuadro: hitPunch.update()
//   hitPunch.clash(event) con los 'blocked' y 'parry' de melee.events (main.js hearPowers)
import * as THREE from 'three';

/** Tuning (hypotheses to tune by playing). `k` is how strong a blow is, 0 (a plain jab) to 1 (the Steel Lance), from
 *  max(damage / DAMAGE, push / PUSH): jab 0, finisher ~0.15, crit ~0.2, pewter charge ~0.5, slam ~0.7, Lance 1. */
export const HIT_PUNCH = {
  DAMAGE: 10, PUSH: 5, FLOOR: 0.8, SPAN: 4,
  /** White flash (real s) and how white (emissive). */
  FLASH: 0.07, FLASH_WHITE: 0.9,
  /** Whole-game freeze (real s) from k 0 to 1; a kill at least KILL. After a freeze no weaker one starts for GAP. */
  FREEZE: [0.03, 0.09], KILL: 0.08, GAP: 0.12,
  /** Camera kick [metres, seconds] for blows that are not melee (melee kicks itself, HIT_FEEL.KICK), from k 0 to 1. */
  KICK: [[0.02, 0.12], [0.07, 0.2]],
  /** Melee only: your bounce back (m/s), from k 0 to 1. */
  RECOIL: [0.6, 1.2],
  /** Chips per blow and their speed (m/s) from k 0 to 1; the death burst POP_CHIPS. */
  CHIPS: [6, 26], SPEED: [2.5, 7], CONE: 0.55, POP_CHIPS: 48, POP_SPEED: [2, 6],
  LIFE: [0.35, 0.8], SIZE: [0.025, 0.07], GRAVITY: 9.8, POOL: 320,
  /** A clash (a blow on a guard, yours or his; parry: yours on time): freeze (real s), sparks (count, m/s, life s, size m),
   *  your bounce back (m/s, melee on his guard) and the clang's loudness (dB). Kick: HIT_FEEL.KICK.guarded (melee.js). */
  CLASH: { FREEZE: 0.045, PARRY_FREEZE: 0.06, SPARKS: 14, PARRY_SPARKS: 22, SPEED: [3, 8], LIFE: [0.12, 0.3], SIZE: [0.012, 0.03],
    RECOIL: 2.4, POOL: 96, COLORS: ['#fff6d8', '#ffe08a', '#ffc34d'] },
  /** A plain coin. FLASH (real s); STAR: the bright point where it went in (real s, m); SPARKS at the entry, EXIT chips out
   *  the far side along its flight (count, m/s, cone); a throw or Burst is the coins within WINDOW real s of the first, and
   *  they share BUDGET bits (the star always shows); only the first freezes (FREEZE) and marks the crosshair (MARK s).
   *  JOLT: the flinch (rad, s), pose only. RICOCHET: the coin flicks off (m/s back, up, side at most; coins.js). */
  COIN: { FLASH: 0.045, STAR: { LIFE: 0.07, SIZE: 0.45 }, SPARKS: 6, EXIT: 6, EXIT_SPEED: [3, 6], EXIT_CONE: 0.3,
    WINDOW: 0.3, BUDGET: 24, FREEZE: 0.025, MARK: 0.12, JOLT: 0.2, JOLT_TIME: 0.18, RICOCHET: [1, 2.4, 0.5] },   // (L50: it still drops near him, < 1.5 m; FG9: side 0.8 → 0.5, at 0.8 a coin thrown far aside rolled 1.55 m)
  /** The Steel Lance: the coin's look, bigger (its freeze and kick are a k 1 blow's: FREEZE, KICK). */
  SPEAR: { FLASH: 0.07, STAR: { LIFE: 0.09, SIZE: 0.6 }, SPARKS: 16, EXIT: 18, EXIT_SPEED: [5, 10], EXIT_CONE: 0.4, CHIP: 1.6 },
  /** Death: he falls and lies LIE game s, then swells INFLATE s (× 1 + SWELL, going white) and pops. */
  POP: { LIE: 2.5, INFLATE: 0.1, SWELL: 0.35 },
  COLORS: ['#4f4a43', '#6e685f', '#8d877c', '#b3ac9f', '#d6cfc1'],
};

const lerp = ([a, b], k) => a + (b - a) * k;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
/** How strong a blow is, 0 to 1. */
export const blowStrength = (damage, push) => clamp01((Math.max(damage / HIT_PUNCH.DAMAGE, push / HIT_PUNCH.PUSH) - HIT_PUNCH.FLOOR) / HIT_PUNCH.SPAN);

export function createHitPunch({ scene, clock, player = null, events, sfx = null, hud = null }) {
  const H = HIT_PUNCH, ctl = player?.ctl;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
  /** A fixed pool of flying bits in one InstancedMesh (no allocation per hit): ash chips (lit) or sparks (unlit, bright). */
  function pool(size, material, colors, life, sizes) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, size);
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false;
    const cs = colors.map((c) => new THREE.Color(c));
    const parts = Array.from({ length: size }, (_, i) => {
      mesh.setColorAt(i, cs[i % cs.length]);
      mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
      return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), spin: new THREE.Vector3(), life: 0, max: 1, size: 0, floor: 0 };
    });
    scene.add(mesh);
    return { mesh, parts, life, sizes, next: 0, live: 0 };
  }
  const chips = pool(H.POOL, new THREE.MeshLambertMaterial(), H.COLORS, H.LIFE, H.SIZE);
  const sparks = pool(H.CLASH.POOL, new THREE.MeshBasicMaterial({ toneMapped: false }), H.CLASH.COLORS, H.CLASH.LIFE, H.CLASH.SIZE);
  /** n bits of `bits` from `at`, along `along` (null: every way) within `cone`, at speeds [lo, hi]; `floor`: where they land. */
  function burst(bits, at, along, n, speed, cone, floor, spreadY = 0, grow = 1) {
    for (let i = 0; i < n; i++) {
      const c = bits.parts[bits.next]; bits.next = (bits.next + 1) % bits.parts.length;
      if (along) {
        dir.copy(along);
        side.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * cone);
        dir.add(side).normalize();
      } else dir.set(Math.random() - 0.5, Math.random() * 0.8 - 0.2, Math.random() - 0.5).normalize();
      c.p.copy(at); c.p.y += (Math.random() - 0.5) * spreadY;
      c.v.copy(dir).multiplyScalar(lerp(speed, Math.random()));
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(30);
      c.max = c.life = lerp(bits.life, Math.random());
      c.size = lerp(bits.sizes, Math.random()) * grow;
      c.floor = floor;
    }
    bits.live = Math.min(bits.live + n, bits.parts.length);   // (update recounts how many are still flying)
  }
  function fly(bits, dt) {
    if (!bits.live) return;
    let alive = 0;
    for (let i = 0; i < bits.parts.length; i++) {
      const c = bits.parts[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) { bits.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
      alive++;
      c.v.y -= H.GRAVITY * dt;
      c.v.multiplyScalar(Math.exp(-1.5 * dt));
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < c.floor) { c.p.y = c.floor; c.v.y *= -0.3; c.v.x *= 0.5; c.v.z *= 0.5; }
      c.r.x += c.spin.x * dt; c.r.y += c.spin.y * dt; c.r.z += c.spin.z * dt;
      m4.compose(c.p, q.setFromEuler(c.r), s3.setScalar(c.size * Math.min(1, 2.5 * c.life / c.max)));   // they shrink away
      bits.mesh.setMatrixAt(i, m4);
    }
    bits.live = alive;
    bits.mesh.instanceMatrix.needsUpdate = true;
  }

  // --- flash: the NPC's own material goes white for a moment (real time, so it shows through the freeze) ---
  const flashes = new Map();   // material → real seconds left
  const flash = (npc, s) => {
    const m = npc.man?.material;
    if (!m?.emissive) return;
    flashes.set(m, Math.max(flashes.get(m) ?? 0, s));
    m.emissive.setScalar(H.FLASH_WHITE);
    stats.flashes++;
  };

  // --- star: where a coin went in, a bright point for a moment (real time) ---
  const starTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,240,200,0.9)'); r.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,250,235,0.95)';   // (four thin rays: a glint, not a blob)
    g.fillRect(30, 0, 4, 64); g.fillRect(0, 30, 64, 4);
    return new THREE.CanvasTexture(c);
  })();
  const stars = Array.from({ length: 8 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
    sp.visible = false; sp.renderOrder = 10; scene.add(sp);
    return { sp, life: 0, max: 1, size: 1 };
  });
  let nextStar = 0;
  const star = (p, { LIFE, SIZE }) => {
    const s = stars[nextStar]; nextStar = (nextStar + 1) % stars.length;
    s.sp.position.copy(p); s.life = s.max = LIFE; s.size = SIZE; s.sp.visible = true;
    s.sp.material.rotation = Math.random() * Math.PI;
    stats.stars++;
  };

  // --- freeze: one at a time, never a long stall ---
  let freezeEnd = -Infinity, freezeS = 0, throwAt = -Infinity, budget = 0;
  const freeze = (s) => {
    const now = clock.wall;
    if (now < freezeEnd + H.GAP && s <= freezeS) return;
    clock.freeze(s); freezeEnd = now + s; freezeS = s;
    stats.freezes++; stats.lastFreeze = s;
  };

  const stats = { hits: 0, flashes: 0, freezes: 0, lastFreeze: 0, pops: 0, clashes: 0, stars: 0, marks: 0 };
  const at = new THREE.Vector3(), way = new THREE.Vector3(), back = new THREE.Vector3(), entry = new THREE.Vector3(), exit = new THREE.Vector3(), mid = new THREE.Vector3();

  /** A coin or the Lance through him: star and sparks where it went in, chips out the far side, the flinch, and (yours,
   *  the first of a throw) the tiny freeze and the hit marker. */
  function pierce({ npc, impulse, damage, attacker, kind, killed, point }) {
    const spear = kind === 'spear', C = spear ? H.SPEAR : H.COIN, byPlayer = attacker === 'player';
    way.copy(impulse).normalize();
    if (way.lengthSq() < 0.5) way.set(0, 0, 1);
    mid.copy(npc.position); mid.y += npc.height * 0.62;
    if (point) mid.y = point.y;
    const r = npc.radius ?? 0.35;
    entry.copy(mid).addScaledVector(way, -r);   // the near side, the far side
    exit.copy(mid).addScaledVector(way, r);
    flash(npc, C.FLASH + (killed ? H.KILL : 0));
    star(entry, C.STAR);
    let first = spear;
    if (!spear) {
      if (clock.wall - throwAt > H.COIN.WINDOW) { throwAt = clock.wall; budget = H.COIN.BUDGET; first = true; }
    }
    const share = (n) => { if (spear) return n; const m = Math.min(n, budget); budget -= m; return m; };   // (a Burst's 8 coins: one budget)
    burst(sparks, entry, back.copy(way).negate().setY(0.35), share(C.SPARKS), H.CLASH.SPEED, 0.9, npc.position.y);
    burst(chips, exit, way, share(C.EXIT), C.EXIT_SPEED, C.EXIT_CONE, npc.position.y, 0, spear ? C.CHIP : 1);
    if (!spear && !killed) {   // L51: a coin never staggers him; the flinch is only the pose, on the side it hit
      const lateral = point ? side.subVectors(point, npc.position).setY(0).cross(way).y : 0;
      npc.man?.jolt?.(way, H.COIN.JOLT, H.COIN.JOLT_TIME, Math.sign(lateral) * Math.min(Math.abs(lateral) / r, 1));
    }
    if (!byPlayer) return;
    if (spear) {
      freeze(Math.max(H.FREEZE[1], killed ? H.KILL : 0));
      player?.kick?.(H.KICK[1][0], H.KICK[1][1], way);
    } else if (first || killed) freeze(killed ? H.KILL : H.COIN.FREEZE);   // no camera kick for a coin: too much with many
    if (first || killed) { hud?.hitMark?.(killed, H.COIN.MARK); stats.marks++; }
  }

  events.on('hit', (e) => {
    const { npc, impulse, damage, attacker, kind, killed, guarded } = e;
    if (kind === 'coin' || kind === 'spear') { stats.hits++; pierce(e); return; }
    stats.hits++;
    const byPlayer = attacker === 'player', push = impulse.length();
    at.copy(npc.position); at.y += npc.height * 0.62;
    way.copy(impulse).setY(Math.max(impulse.y, 0)).normalize();
    if (push < 1e-4) way.set(0, 1, 0);
    way.y += 0.25;
    if (guarded) {   // on his spear: a clash, not a weaker hit (melee already sounds the muffled punch and kicks)
      at.addScaledVector(way.set(impulse.x, 0, impulse.z).normalize(), -0.35);   // (the spear, in front of him)
      clashAt(at, way.negate().setY(0.3), false, npc.position.y);
      if (byPlayer && ctl) ctl.velocity.addScaledVector(side.set(impulse.x, 0, impulse.z).normalize(), -H.CLASH.RECOIL);   // thrown back
      return;
    }
    const k = blowStrength(damage, push);
    flash(npc, H.FLASH + (killed ? H.KILL : 0));
    burst(chips, at, way, Math.round(lerp(H.CHIPS, killed ? Math.max(k, 0.5) : k)), H.SPEED.map((v) => v * (0.7 + 0.6 * k)), H.CONE, npc.position.y);
    // the sound: fists (melee events) already sound in main.js hearPowers (coins and the Lance too, as coin_hit, on the
    // impact frame); whatever else (pewter, steel skills, a tamed NPC's blow) gets the punch, heavier with k
    if (kind !== 'melee') sfx?.play('blow', npc.position, { weight: k });
    if (!byPlayer) return;   // (an NPC's blow on another: no freeze nor kick from far away)
    freeze(Math.max(lerp(H.FREEZE, k), killed ? H.KILL : 0));
    if (kind !== 'melee') player?.kick?.(lerp([H.KICK[0][0], H.KICK[1][0]], k), lerp([H.KICK[0][1], H.KICK[1][1]], k), way);
    else if (ctl) ctl.velocity.addScaledVector(side.copy(impulse).setY(0).normalize(), -lerp(H.RECOIL, k));   // you bounce back
  });
  events.on('pop', ({ npc, point }) => {
    stats.pops++;
    if (point) at.copy(point); else { at.copy(npc.position); at.y += npc.height * 0.5; }
    burst(chips, at, null, H.POP_CHIPS, H.POP_SPEED, 0, npc.position.y, 0.3);
    sfx?.play('pop', at);
  });

  /** A clash at `at`: sparks along `along`, the clang (with the muffled punch when `muffle`), a short freeze. */
  function clashAt(at, along, parry, floor, muffle = false) {
    const C = H.CLASH;
    stats.clashes++;
    burst(sparks, at, along, parry ? C.PARRY_SPARKS : C.SPARKS, C.SPEED, 0.9, floor);
    if (muffle) sfx?.play('punch', at, { guarded: true });
    sfx?.play('clang', at, { parry });
    freeze(parry ? C.PARRY_FREEZE : C.FREEZE);
  }
  const contact = new THREE.Vector3(), toFoe = new THREE.Vector3();

  return {
    stats,
    /** Your guard takes a blow (melee.js 'blocked' or 'parry' event, { attacker }): it clashes like his. */
    clash(e) {
      if (!ctl) return;
      toFoe.set(0, 0, 0);
      if (e.attacker?.position) toFoe.subVectors(e.attacker.position, ctl.position).setY(0);
      if (toFoe.lengthSq() < 1e-4) toFoe.set(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
      toFoe.normalize();
      contact.copy(ctl.position).addScaledVector(toFoe, 0.4); contact.y += 1.3;
      clashAt(contact, toFoe.setY(0.3), e.type === 'parry', ctl.position.y, true);
    },
    /** Every frame, after the world moved: the bits with the game's dt, the flashes with real time. */
    update() {
      const dt = clock.dt, real = clock.paused ? 0 : clock.real;
      for (const [m, t] of flashes) {
        const left = t - real;
        if (left <= 0) { m.emissive.setScalar(0); flashes.delete(m); } else flashes.set(m, left);
      }
      fly(chips, dt); fly(sparks, dt);
      for (const s of stars) {
        if (!s.sp.visible) continue;
        s.life -= real;
        if (s.life <= 0) { s.sp.visible = false; continue; }
        const f = s.life / s.max;
        s.sp.scale.setScalar(s.size * (0.6 + 0.4 * f)); s.sp.material.opacity = f;
      }
    },
    /** Chips and sparks flying now (for the checks). */
    get chips() { return chips.live; },
    get sparks() { return sparks.live; },
    /** Stars showing now. */
    get stars() { return stars.filter((s) => s.sp.visible).length; },
  };
}
