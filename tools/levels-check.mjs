// F35, F36: the levels of src/levels. Each station is played with the real powers (same calls as the keys) and both goals have to
// be met by what happens in the game: if a power changes and its station can no longer be passed, this says which one.
//   npm run build && node tools/levels-check.mjs [acero …] [--min|--max] [--solo=iron_swing] [--log]     (npm run levels; in check: `niveles`)
import { openLab } from './lab.mjs';

/** Runs in the page: what a player does in each station. */
export function setup() {
  const g = window.game, { stage, player, slots, progress, melee, vitals, metals, lockOn } = g, ctl = player.ctl;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const V = (x, y, z) => ctl.position.clone().set(x, y, z);
  const h = window.h = {
    S: stage.S, safe: true, note: '',
    async wait(n) { for (let i = 0; i < n; i++) { if (h.safe && !vitals.dead) vitals.health = vitals.maxHealth; await window.lab.step(1 / 60, 1); } },
    async until(ok, max = 300, each) { for (let i = 0; i < max && !ok(); i++) { each?.(i); await h.wait(1); } return ok(); },
    code(id) { const i = progress.slots.indexOf(id); return i >= 0 ? progress.keys[i] : progress.coinKey; },
    down: (id) => slots.press(h.code(id)), up: (id) => slots.release(h.code(id)),
    async use(id, hold = 3) { const ok = h.down(id); await h.wait(hold); h.up(id); return ok; },
    /** Camera towards a point of the world, as with the mouse. */
    look(p, up = 1.1) {
      const dx = p.x - ctl.position.x, dz = p.z - ctl.position.z;
      player.look.y = Math.atan2(-dx, -dz); player.look.x = Math.max(Math.min(Math.atan2(p.y + up - ctl.position.y - 1.75, Math.hypot(dx, dz)), 1.2), -1.2);
    },
    /** Puts the crosshair on him: the camera goes over her shoulder, so looking from her body passes beside him (more, the closer he is). */
    async aim(n) {
      for (let i = 0; i < 6; i++) {
        h.look(n.position, 1.1); player.look.x += h.off?.x ?? 0; player.look.y += h.off?.y ?? 0; await h.wait(1);
        const d = g.camera.getWorldDirection(V(0, 0, 0)), to = n.position.clone().setY(n.position.y + 1.1).sub(g.camera.position);
        h.off = { x: (h.off?.x ?? 0) + Math.atan2(to.y, Math.hypot(to.x, to.z)) - Math.asin(d.y), y: (h.off?.y ?? 0) + wrap(Math.atan2(-to.x, -to.z) - Math.atan2(-d.x, -d.z)) };
      }
      h.off = null;
    },
    foes: () => stage.foes.filter((f) => !f.ally && !f.down && !f.surrendered),
    near: () => h.foes().sort((a, b) => a.position.distanceTo(ctl.position) - b.position.distanceTo(ctl.position))[0],
    /** Puts her `d` m from `n`, on the side she comes from or at his back, looking at him. */
    async at(n, d = 1.4, back = false) {
      const dir = back ? n.heading.clone().setY(0).normalize().negate() : ctl.position.clone().sub(n.position).setY(0).normalize();
      if (!dir.lengthSq()) dir.set(0, 0, 1);
      ctl.position.copy(n.position).addScaledVector(dir, d); ctl.position.y = Math.max(n.position.y, 0) + 0.02; ctl.velocity.set(0, 0, 0);
      h.look(n.position); await h.wait(2); h.look(n.position);
    },
    async lock(n) { lockOn.release(); for (let i = 0; i < 8 && lockOn.target !== n; i++) { h.look(n.position); await h.wait(2); lockOn.next(); } return lockOn.target === n; },
    async punch(n, times = 1, back = false) { for (let i = 0; i < times && !n.down; i++) { await h.at(n, 1.3, back); melee.attack(); await h.wait(26); } },
    /** Walks to (x, z) with the keys. */
    async walk(x, z, max = 400) {
      await h.until(() => Math.hypot(x - ctl.position.x, z - ctl.position.z) < 0.7, max, () => {
        const r = wrap(Math.atan2(-(x - ctl.position.x), -(z - ctl.position.z)) - player.look.y);
        player.drive = { x: -Math.sin(r), y: Math.cos(r) };
      });
      player.drive = null;
    },
  };
  /** Waits, in front of him, until his blow is `lead` s from landing. */
  const strike = (lead) => h.until(() => h.foes().some((n) => n.attack?.phase === 'windup' && ['thrust', 'sweep', 'lunge'].includes(n.attack.kind) && n.attack.windup - n.attack.t <= lead
    && n.position.distanceTo(ctl.position) < 4 && (h.look(n.position), true)), 900, () => { const n = h.near(); if (n) h.look(n.position); });
  /** Steers in the air (or on foot) to `to` on one axis, braking before it. */
  const steer = (axis, to) => { const want = Math.max(Math.min((to - ctl.position[axis]) * 1.6, 6), -6) - ctl.velocity[axis], k = Math.max(Math.min(want, 1), -1); player.drive = axis === 'x' ? { x: k, y: 0 } : { x: 0, y: -k }; };

  window.play = {
    // --- steel ---
    async steel_light_push() {
      h.look(V(-5, 0.25, -5), 0); await h.wait(4); await h.use('steel_light_push', 12); await h.wait(20);
      // between the ingot and the foundry: jump, push it, let go above the roof and drift onto it
      const ingot = V(-4, 0.2, -18.5);
      ctl.position.set(-3, 0.05, -18.5); ctl.velocity.set(0, 0, 0); h.look(ingot, 0); await h.wait(4);
      player.drive = { x: 0, y: 0, jump: true }; await h.wait(4); player.drive = { x: 0, y: 0 };
      h.down('steel_light_push'); await h.until(() => ctl.position.y > 9.2, 200, () => h.look(ingot, 0)); h.up('steel_light_push');
      player.look.set(-0.3, 0, 0); let top = 0; await h.until(() => ctl.onFloor, 400, () => { steer('x', 8.5); top = Math.max(top, ctl.position.y); }); player.drive = null;
      h.note = `llega a ${top.toFixed(1)} m, cae en x ${ctl.position.x.toFixed(1)} y ${ctl.position.y.toFixed(1)}`;
      if (ctl.position.y > 7) await h.walk(8.5, -18.5);
    },
    async steel_combat_coin() {
      for (let i = 0; i < 9 && h.S.hits((e) => e.kind === 'coin') < 3; i++) { await h.lock(h.near()); await h.use('steel_combat_coin'); await h.wait(40); }
      for (let i = 0; i < 12 && h.foes().length && !stage.passed; i++) {
        const n = h.foes()[0]; lockOn.release(); await h.at(n, 15);
        player.look.x = -1.4; await h.wait(25); h.down('steel_combat_coin'); await h.until(() => ctl.position.y > 4, 90); h.up('steel_combat_coin'); h.look(n.position); await h.wait(6); h.look(n.position); await h.wait(3);
        await h.use('steel_combat_coin', 24); await h.wait(30);
      }
    },
    async steel_shotgun() { for (let i = 0; i < 3 && h.near(); i++) { const n = h.near(); await h.at(n, 1.8); await h.aim(n); await h.use('steel_shotgun', 14); await h.wait(60); slots.resetCooldowns(); } },
    async steel_coin_shield() {
      for (let i = 0; i < 8 && !h.S.n('deflected'); i++) { await strike(0.3); if (!g.steelSkills.shield) { slots.resetCooldowns(); await h.use('steel_coin_shield'); } await h.wait(40); }
      for (let i = 0; i < 4 && !stage.passed && h.near(); i++) {
        await h.at(h.near(), 1.5); if (!g.steelSkills.shield) { await h.use('steel_coin_shield'); await h.until(() => g.steelSkills.shield, 60); }   // (again with it up puts it away)
        for (let k = 0; k < 9 && h.near(); k++) { const m = h.near(); h.look(m.position); if (m.position.distanceTo(ctl.position) > 1.8) await h.at(m, 1.3); if (h.S.n('deflected') && (h.S.mem.shielded ?? 0) < 5) melee.attack(); await h.wait(28); }
        await h.wait(80);
      }
    },
    async steel_magnetic_field() {
      for (let i = 0; i < 5 && h.S.n('deflect') < 3; i++) {
        await h.at(stage.foes.find((f) => f.kind === 'lanzamonedas' && !f.down), 10); slots.resetCooldowns(); await h.use('steel_magnetic_field');
        await h.until(() => h.S.n('deflect') >= 3, 280);
      }
      slots.resetCooldowns(); await h.use('steel_coin_shield'); await h.wait(10);
      await h.at(h.foes().find((f) => f.kind === 'soldado') ?? h.near(), 1.8); await h.use('steel_magnetic_field'); await h.wait(60);
    },
    // --- iron ---
    async iron_pull() {
      player.look.set(0.2, 0, 0); player.drive = { x: 0, y: 1, sprint: true }; await h.until(() => ctl.position.z < 79.4, 160);
      player.drive = { x: 0, y: 1, sprint: true, jump: true }; await h.wait(10); h.down('iron_pull');
      let low = 9; await h.until(() => ctl.onFloor || ctl.position.z < 30, 1500, () => { low = Math.min(low, ctl.position.y); }); h.up('iron_pull'); player.look.set(-0.3, 0, 0); await h.until(() => ctl.onFloor, 300, () => steer('z', 16)); player.drive = null;
      h.note = `${h.S.mem.swung} vaivenes, cae en z ${ctl.position.z.toFixed(1)} y ${ctl.position.y.toFixed(1)}`;
      await h.wait(30); if (ctl.position.y > 4) await h.walk(0, 16, 300);
    },
    async iron_swing() {
      player.look.set(0.35, 0, 0); player.drive = { x: 0, y: 1, sprint: true }; await h.wait(20);
      player.drive = { x: 0, y: 1, sprint: true, jump: true }; await h.wait(10); h.look(V(-2, 12.7, -6), 0); await h.wait(1); h.down('iron_swing');
      let top = 0; await h.until(() => ctl.velocity.y > 2 && ctl.velocity.length() > 13, 400, () => { top = Math.max(top, ctl.velocity.length()); }); h.up('iron_swing'); await h.wait(5); player.drive = null; await h.wait(60);
      h.note = `máxima ${top.toFixed(1)} m/s`;
    },
    async iron_claw() { for (let i = 0; i < 3 && !stage.passed; i++) { const n = h.foes()[0], k = h.S.n('arrived'); await h.at(n, 8); await h.lock(n); slots.resetCooldowns(); await h.use('iron_claw'); if (await h.until(() => h.S.n('arrived') > k, 120)) await h.punch(n); } },
    async iron_snatch() { for (let i = 0; i < 3 && !stage.passed; i++) { const n = h.near(); await h.at(n, 6); await h.lock(n); slots.resetCooldowns(); await h.use('iron_snatch'); await h.wait(230); } },
    async iron_well() {
      await h.wait(50); const a = h.foes().reduce((p, f) => p.add(f.position), V(0, 0, 0)).multiplyScalar(1 / h.foes().length); h.look(a, 0); await h.wait(2); await h.use('iron_well'); await h.wait(110);
      const w = g.ironSkills.well?.point ?? a; for (const n of h.foes().sort((x, y) => x.position.distanceTo(w) - y.position.distanceTo(w)).slice(0, 3)) await h.punch(n);
    },
    // --- pewter ---
    async pewter_dash() { for (let i = 0; i < 8 && !stage.passed; i++) { await strike(0.12); player.drive = { x: 0, y: 1 }; await h.use('pewter_dash'); player.drive = null; await h.wait(50); slots.resetCooldowns(); } },
    async pewter_charge() { const n = h.foes()[0]; ctl.position.set(0, 0.02, n.position.z + 4); player.look.set(-0.1, 0, 0); await h.wait(3); await h.use('pewter_charge'); await h.wait(60); },
    async pewter_riposte() { for (let i = 0; i < 6 && !stage.passed && h.near(); i++) { const n = h.near(), r = h.S.n('riposte'); await strike(0.3); slots.resetCooldowns(); await h.use('pewter_riposte'); if (await h.until(() => h.S.n('riposte') > r, 60)) await h.punch(n); await h.wait(20); } },
    async pewter_postpone() {
      h.safe = false; await h.at(h.foes().find((f) => f.kind === 'koloss'), 2.4); await h.wait(30); vitals.health = vitals.maxHealth; await h.use('pewter_postpone');
      await h.until(() => !g.pewterSkills.postponing, 900, (i) => { if (i % 40 === 0) ctl.position.lerp(h.near().position, 0.4); }); ctl.position.set(0, 0.02, 15);
      await h.until(() => stage.passed, 400, () => { ctl.position.z = 15; }); h.note = `postergado ${h.S.mem.owed}`; h.safe = true;
    },
    async pewter_frenzy() { const n = h.near(); await h.at(n, 2); await h.use('pewter_frenzy');
      for (let i = 0; i < 30 && !stage.passed; i++) { if (n.attack && n.attack.phase !== 'recover') { await h.at(n, 6); await h.until(() => !n.attack || n.attack.phase === 'recover', 90); } await h.punch(n, 1, true); }   // (out when he winds up, in when he is done)
    },
    // --- tin ---
    async tin_senses() { await h.wait(120); await h.punch(h.near(), 2, true); },
    async tin_read() { for (let i = 0; i < 24 && !stage.passed; i++) { if (h.near().position.distanceTo(ctl.position) > 4) await h.at(h.near(), 2.5); await strike(0.13 + (i % 4) * 0.02); player.drive = { x: 1, y: 0, roll: true }; await h.wait(2); player.drive = null; await h.wait(50); } },
    async tin_mark() { const n = h.foes()[0]; await h.lock(n); await h.use('tin_mark'); for (let i = 0; i < 12 && !stage.passed && !n.down; i++) await h.punch(n, 1, true); },
    async tin_trail() {
      await h.wait(20); await h.use('tin_trail'); await h.wait(10);
      const crouch = async (on) => { for (let i = 0; i < 6 && !!ctl.crouched !== on; i++) { player.drive = { x: 0, y: 0, crouch: true }; await h.wait(1); player.drive = null; await h.wait(1); } };   // (FE1: crouched, as it is played)
      // in the gaps of the rounds: she waits while somebody near the stretch to the next corner is looking at it (FE1: they see ahead)
      const free = (x, z) => h.foes().every((n) => {
        const ax = ctl.position.x, az = ctl.position.z, dx = x - ax, dz = z - az, l2 = dx * dx + dz * dz || 1;
        const gap = (q) => { const t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / l2)); return Math.hypot(ax + dx * t - q.x, az + dz * t - q.z); };
        // (crouched, as the Trail shows where he will be and which way he will walk while she crosses: never within his sight ahead,
        //  7 m crouched, unless walking away from the stretch; never within his side sight, 2.8 m)
        const pts = [n.position, ...n.futureRoute(Math.ceil(Math.sqrt(l2) / 1.2) + 2)];
        let hx = n.heading.x, hz = n.heading.z, px = hx, pz = hz;   // (p: the way he came: at the end of his round he stands a while still looking that way)
        const looksAway = (q, x0, z0) => [0, 0.5, 1].every((k) => x0 * (ax + dx * k - q.x) + z0 * (az + dz * k - q.z) < 0);
        return pts.every((q, i) => {
          if (i && Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) > 0.3) { px = hx; pz = hz; hx = q.x - pts[i - 1].x; hz = q.z - pts[i - 1].z; }
          const d = gap(q), away = looksAway(q, hx, hz) && looksAway(q, px, pz);
          return d > 7.6 || (d > 3.4 && away);
        });
      });
      for (const [x, z] of [[-5, -88], [-4.5, -92.5], [-13, -93], [-13.5, -113], [-4.8, -119], [0, -119.5]]) { await crouch(true); await h.until(() => free(x, z) || h.S.mem.seen, 2400); await h.walk(x, z, 1500); if (h.S.mem.seen) break; }
      h.note = h.S.mem.seen ? `visto en ${ctl.position.x.toFixed(0)}, ${ctl.position.z.toFixed(0)}` : 'sin que lo vean';
    },
    async tin_extreme() { await h.use('tin_extreme'); await h.wait(40); for (const n of h.foes().slice(0, 3)) await h.punch(n, 1, true); },
    // --- zinc ---
    async zinc_provoke() { await h.at(h.near(), 8); await h.use('zinc_provoke'); for (let i = 0; i < 10 && !stage.passed && h.near(); i++) await h.punch(h.near()); },
    async zinc_rally() { await h.wait(20); await h.use('zinc_rally'); for (let i = 0; i < 12 && !stage.passed && h.near(); i++) await h.punch(h.near()); },
    async zinc_discord() {
      for (let i = 0; i < 4 && !h.S.n('controlled'); i++) { const n = h.foes()[0]; await h.at(n, 15); await h.lock(n); slots.resetCooldowns(); await h.use('zinc_discord'); await h.until(() => h.S.n('controlled'), 420); }
      await h.until(() => stage.passed, 900);
    },
    async zinc_contagion() { const n = h.foes()[0]; ctl.position.set(0, 0.02, n.position.z + 18); await h.lock(n); await h.use('zinc_provoke'); await h.wait(25); await h.lock(n); await h.use('zinc_contagion'); await h.wait(30); },
    async zinc_burst() {
      const n = h.foes()[0], charged = () => h.S.all('charge').some((e) => e.count >= 3);
      for (let i = 0; i < 4 && !h.S.n('controlled'); i++) { await h.at(n, 14); await h.lock(n); slots.resetCooldowns(); await h.use('zinc_discord'); await h.until(() => h.S.n('controlled'), 420); }
      await h.lock(n); await h.use('zinc_provoke'); await h.wait(20); await h.lock(n); await h.use('zinc_contagion'); await h.wait(20);
      if (!charged()) { slots.resetCooldowns(); await h.use('zinc_provoke'); await h.wait(20); h.note = 'la tercera carga, con otro Provocar'; }
      await h.lock(n); await h.use('zinc_burst'); await h.wait(40);
    },
    // --- brass ---
    async brass_calm() { for (let i = 0; i < 4 && !h.S.n('calmed'); i++) { const n = h.foes()[0]; await h.at(n, 14.5); await h.lock(n); slots.resetCooldowns(); await h.use('brass_calm'); await h.until(() => h.S.n('calmed'), 420); } await h.punch(h.S.all('calmed')[0].npc); },
    async brass_dishearten() { const n = h.near(); await h.at(n, 6); await h.lock(n); await h.use('brass_dishearten'); for (let i = 0; i < 9 && !stage.passed; i++) await h.punch(n); },
    async brass_field() { await h.wait(60); const n = h.foes()[1]; await h.lock(n); await h.use('brass_field'); await h.until(() => stage.passed, 400); },
    async brass_yield() { for (const n of h.foes()) { for (let i = 0; i < 12 && n.health >= n.maxHealth * 0.25; i++) await h.punch(n); await h.lock(n); slots.resetCooldowns(); await h.use('brass_yield'); await h.wait(20); } },
    async brass_relief() { await h.at(h.near(), 10); await h.until(() => h.S.mem.felt, 400); await h.until(() => h.S.mem.was, 200); await h.use('brass_relief'); await h.wait(5); },
    // --- copper ---
    async copper_vanish() { await h.wait(60); await h.use('copper_vanish'); await h.wait(30); await h.at(h.near(), 2.2, true); melee.attack(); await h.wait(30); },
    async copper_decoy() { await h.until(() => h.near().position.distanceTo(ctl.position) < 5, 300); await h.use('copper_decoy'); ctl.position.x += 11; await h.until(() => h.S.n('decoyBlast'), 800); await h.wait(4); },
    async copper_cloud() {
      await h.wait(10);
      for (const [x, z] of [[-5.5, -56.5], [-1, -62], [0, -68], [0, -74], [0, -80], [0, -86], [0, -91], [0, -95]]) {
        h.look(V(x, 0, z), 0); await h.until(() => slots.secondsLeft('copper_cloud') === 0, 600); await h.use('copper_cloud'); await h.wait(6); await h.walk(x, z, 240);
        if (h.S.mem.seen) break;
      }
      h.note = h.S.mem.seen ? `visto en z ${ctl.position.z.toFixed(0)}` : 'sin que lo vean';
    },
    async copper_mirror() { await h.at(h.foes()[0], 10); await h.until(() => metals.flareBlocked || metals.rioted, 300); await h.use('copper_mirror'); await h.until(() => h.S.n('mirrored'), 300); await h.punch(h.S.all('mirrored')[0].npc, 3); },
    async copper_step() { await h.wait(60); const p = ctl.position.clone(); await h.use('copper_step'); await h.wait(30); await h.until(() => stage.passed, 320, () => ctl.position.copy(p)); },
    // --- bronze ---
    async bronze_pulse() { await h.use('bronze_pulse'); await h.wait(30); h.note = h.S.mem.seen ? 'lo notaron' : 'sin que lo noten'; await h.punch(stage.foes.find((f) => f.kind === 'nacido'), 5, true); },
    async bronze_probe() { const n = h.near(); await h.lock(n); await h.use('bronze_probe'); for (let i = 0; i < 5 && !h.S.n('calmed'); i++) { await h.at(n, 14); await h.lock(n); slots.resetCooldowns(); await h.use('brass_calm'); await h.until(() => h.S.n('calmed'), 420); } },
    async bronze_warning() {   // she keeps her distance and rolls aside when the arrow shows
      let seen = 0, hold = 0;
      await h.until(() => stage.passed, 3600, () => {
        const m = h.near(), k = h.S.n('warning'); if (!m) return; h.look(m.position);
        const d = m.position.distanceTo(ctl.position); if (d < 21) { ctl.position.addScaledVector(V(0, 0, 0).subVectors(ctl.position, m.position).setY(0).normalize(), 22 - d); ctl.position.x = Math.max(Math.min(ctl.position.x, 8), -8); }
        if (k > seen) { seen = k; hold = 24; }
        player.drive = hold-- > 0 ? { x: seen % 2 ? 1 : -1, y: 0, roll: hold === 14 } : null;
      });
      player.drive = null;
    },
    async bronze_reserves() { const n = stage.foes.find((f) => f.kind === 'lanzamonedas'); await h.at(n, 8); await h.use('bronze_pulse'); await h.lock(n); await h.wait(150); for (let i = 0; i < 25 && !n.down; i++) await h.punch(n, 1, true); },
    async bronze_heartbeat() { await h.use('bronze_pulse'); await h.wait(10); await h.use('bronze_heartbeat'); await h.wait(10); },
    // --- builds: how the card says they are played; `final` finishes what is left ---
    async 'Tres centinelas'() { for (const n of [...h.foes()]) { slots.resetCooldowns(); await h.use('tin_mark'); await h.use('copper_vanish'); await h.wait(40); await h.at(n, 2.2, true); melee.attack(); await h.wait(30); await h.punch(n, 12, true); } await window.play.final(); },
    async 'El Ojo'() { const n = stage.foes.find((f) => f.kind === 'ojo'); await h.use('copper_vanish'); await h.punch(n, 25, true); await window.play.final(); },
    async 'El Nacido y su guardia'() { const n = stage.foes.find((f) => f.kind === 'nacido'); await h.lock(n); await h.use('tin_mark'); await h.use('pewter_frenzy'); await h.punch(n, 40, true); await window.play.final(); },
    async 'La mecha'() { await window.play.zinc_burst(); await window.play.final(); },
    async yields() { for (const n of [...h.foes()]) { for (let i = 0; i < 40 && !n.down && !n.surrendered; i++) { if (n.health <= n.maxHealth * 0.25) { await h.lock(n); slots.resetCooldowns(); await h.use('brass_yield'); await h.wait(10); } else await h.punch(n, 1, n.health > n.maxHealth * 0.5); } } await window.play.final(); },
    async 'Los invitados'() { await window.play.yields(); },
    async 'El baile'() { await window.play.yields(); },
    async 'El guardaespaldas'() { const n = h.foes()[0]; for (let i = 0; i < 5 && !h.S.n('controlled'); i++) { slots.resetCooldowns(); await h.use('copper_vanish'); await h.at(n, 14); await h.lock(n); await h.use('bronze_probe'); await h.lock(n); await h.use('zinc_discord'); await h.until(() => h.S.n('controlled') || !g.zincSkills.casting, 420); } await window.play.final(); },
    async stops() { for (let i = 0; i < 14 && !stage.goals()[1].ok && h.near(); i++) { await strike(0.3); slots.resetCooldowns(); await h.use('pewter_riposte'); await h.wait(40); } await window.play.final(); },
    async 'Aguantar'() {
      const k = stage.foes[0]; await h.at(k, 2.4); await h.use('pewter_postpone'); h.safe = false;
      await h.until(() => !g.pewterSkills.postponing, 700, (i) => { if (i % 40 === 0 && h.near()) ctl.position.lerp(h.near().position, 0.5); }); h.safe = true; await h.until(() => stage.passed, 2400);
    },
    async 'La puerta'() { await window.play.stops(); },
    async 'Nadie pasa'() { await window.play.stops(); },
    async 'Cinc y latón'() { await window.play.copper_mirror(); await window.play.final(); },
    async 'El Nacido de la bruma'() { for (const n of [...h.foes()].reverse()) await h.punch(n, 60, true); await window.play.final(); },
    /** A place to reach: the ways of the metal levels. */
    async reach() {
      const { goal } = stage.def.stations[stage.station];
      if (goal === 'far') return window.play.tin_trail();
      if (goal === 'ledge') return window.play.iron_pull();
      player.look.set(0.35, 0, 0); await window.play.cranes();
    },
    /** From crane to crane with the pull held, and down on the second ledge. */
    async cranes() {
      player.drive = { x: 0, y: 1, sprint: true }; await h.wait(20); player.drive = { x: 0, y: 1, sprint: true, jump: true }; await h.wait(10); h.down('iron_pull');
      await h.until(() => ctl.position.z < -24, 900); h.up('iron_pull');
      player.look.set(-0.3, 0, 0); await h.until(() => ctl.onFloor, 300, () => { steer('z', -44); });
      h.note = `cae en ${ctl.position.toArray().map((v) => v.toFixed(1))}`; player.drive = null; if (ctl.position.y > 3) await h.walk(0, -44, 300);
    },
    /** A last fight, or a phase of a build: every power it has, then fists at his back until nobody is left. */
    async final() {
      for (const id of progress.slots.slice(0, 10).filter(Boolean)) { const n = h.near(); if (!n) break; if (n.position.distanceTo(ctl.position) > 6) await h.at(n, 3); await h.lock(n); await h.use(id, id === 'steel_shotgun' ? 14 : 3); await h.wait(25); }
      for (let i = 0; i < 260 && h.near() && !stage.goals()[0].ok; i++) {
        const n = h.near();
        if (n.position.y > 1 || (n.kind === 'lanzamonedas' && i % 2)) { await h.at(n, 5); await h.lock(n); await h.use('steel_combat_coin', 2); await h.wait(24); } else await h.punch(n, 1, true);
      }
    },
  };
}

export async function levelsCheck({ only = [], powers = ['min', 'max'], solo = null, trace = false, verbose = false } = {}) {
  const lab = await openLab({ width: 960, height: 540 });
  let played = 0, bad = 0;
  try {
    const probe = await lab.open('?capture&debug&sala=metal-acero');
    const ids = (await probe.evaluate(() => window.game.levels.map((l) => l.id))).filter((id) => !only.length || only.some((o) => id.includes(o)));
    // the keys, and what happens when she dies: back to the same station, with everything in place
    await probe.evaluate(setup);
    const keys = await probe.evaluate(async () => {
      const { stage, progress, vitals, player } = window.game, h = window.h, key = async (code) => { dispatchEvent(new KeyboardEvent('keydown', { code })); await h.wait(2); }, out = {};
      await key('Digit7'); await key('Digit7'); out.next = stage.station; await key('Digit6'); out.prev = stage.station;
      await key('Digit9'); out.max = progress.skillLevel('steel_shotgun'); await key('Digit9'); out.min = progress.skillLevel('steel_shotgun');
      h.safe = false; for (let i = 0; i < 9 && !vitals.dead; i++) { vitals.hurt(60); await h.wait(40); } out.dead = vitals.dead;
      await h.until(() => !vitals.dead, 900); await h.wait(5);
      const [x, z] = stage.spots[1].from; out.back = !vitals.dead && stage.station === 1 && Math.hypot(player.ctl.position.x - x, player.ctl.position.z - z) < 3 && stage.foes.every((f) => !f.down);
      return out;
    });
    const right = keys.next === 2 && keys.prev === 1 && keys.max === 5 && keys.min === 1 && keys.dead && keys.back;
    if (!right) bad++;
    if (verbose || !right) console.log(`  ${right ? 'ok   ' : 'FALLA'} teclas y morir ${JSON.stringify(keys)}`);
    await probe.close();
    for (const id of ids) for (const power of powers) {
      const page = await lab.open(`?capture&debug&sala=${id}&poder=${power}`);
      await page.evaluate(setup);
      // a build has to be one the player could really have: its parents, its points and ten slots
      const wrong = await page.evaluate(() => {
        const { stage, progress } = window.game, d = stage.def; if (d.kind !== 'build') return '';
        stage.go(0);
        const spent = Object.values(d.stats(stage.power)).reduce((n, v) => n + v, 0);
        return [!progress.isValid() && `puntos o requisitos (${progress.pointsSpent()} de ${progress.pointsTotal()})`, spent > progress.level && `${spent} puntos de stat`, d.slots.length > 10 && 'más de 10 ranuras',
          d.slots.some((id) => !progress.skillLevel(id)) && 'una ranura sin aprender'].filter(Boolean).join(', ');
      });
      if (wrong) { bad++; console.log(`  FALLA ${id} ${power}: ${wrong}`); }
      const stations = await page.evaluate(() => window.game.stage.def.stations.map((s) => s.skill ?? s.title));
      for (let i = 0; i < stations.length; i++) {
        if (solo && stations[i] !== solo) continue;
        // (the enemies move by chance: up to eight tries, as many as a player would take)
        let r, tries = 0;
        do r = await page.evaluate(async (k) => {
          const { stage } = window.game, st = stage.def.stations[k], h = window.h;
          h.note = ''; h.safe = true; stage.go(k); await h.wait(20);
          try { await (window.play[st.skill] ?? window.play[st.title] ?? (st.goal ? window.play.reach : window.play.final))(); } catch (e) { h.note += ` ERROR ${e.message}`; }
          await h.wait(3);
          const left = h.near(); if (left && !st.goal && !st.skill) h.note += ` queda ${left.kind} en ${left.position.toArray().map((v) => v.toFixed(0))}, vida ${left.health.toFixed(0)}, ella en ${window.game.player.ctl.position.toArray().map((v) => v.toFixed(0))}`;
          return { last: !st.skill, goals: stage.goals(), note: h.note, taken: Math.round(stage.summary().taken), log: stage.log.map((e) => `${e.t.toFixed(1)} ${e.type}${e.id ? ` ${e.id}` : ''}${e.damage ? ` ${e.damage.toFixed(0)}` : ''}${e.npc ? ` @${stage.foes.indexOf(e.npc)}` : ''}${e.why ? ` ${e.why}` : ''}${e.mine ? ' mío' : ''}${e.crit ? ' crit' : ''}${e.count !== undefined ? ` ×${e.count}` : ''}`) };
        }, i); while (++tries < 8 && r.goals.some((g) => !g.ok && (!r.last || g.label === 'Objetivo')));
        if (tries > 1) r.note += ` (intento ${tries})`;
        played++;
        if (trace) console.log(r.log.join(' | '));
        // (in a last fight the style goal is a challenge: only the main one is asked for)
        const fails = r.goals.filter((g) => !g.ok && (!r.last || g.label === 'Objetivo')), wrong = fails.length > 0 || /ERROR/.test(r.note);
        if (wrong) bad++;
        if (verbose || wrong) console.log(`  ${wrong ? 'FALLA' : 'ok   '} ${id} ${power} ${stations[i]}: ${r.goals.map((g) => `${g.have}/${g.need}`).join(' · ')} ${r.note}${r.taken ? ` (recibió ${r.taken})` : ''}`);
      }
      await page.close();
    }
    for (const e of new Set(lab.errors)) { bad++; console.log(`  FALLA error en la página: ${e}`); }
  } finally { await lab.close(); }
  console.log(`niveles: ${played} estaciones jugadas, ${bad} con problemas`);
  return bad === 0;
}

if (process.argv[1]?.endsWith('levels-check.mjs')) {
  const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--'));
  const powers = args.includes('--min') ? ['min'] : args.includes('--max') ? ['max'] : ['min', 'max'];
  process.exit((await levelsCheck({ only, powers, solo: args.find((a) => a.startsWith('--solo='))?.slice(7), trace: args.includes('--log'), verbose: true })) ? 0 : 1);
}
