// F35: the levels where each power is tried as in the game (?sala=metal-acero … ?sala=build-sigilo; Escape → Salas).
// A level is a place (scenes.js) with stations: each one puts its enemies, says what the power does, its numbers and how it is
// best used, and checks two goals with what really happened (`log`: casts, hits, events of every power), never with a key.
//   const level = createLevel(def, { power: 'min' | 'max', ...game });   every frame: level.update(dt)
//   level.go(i) · level.restart() · level.setPower('max') · level.station · level.goals() · level.summary()
// def: { id, name, scene, weather, stations: [station], skills(power) → { id: points }, slots: [ids], stats?, foes?(power, kind) → difficulty }
// station: { spot (index of the scene's), skill | title, what, how: [], stats: [[label, level → text]], goals: [{ text, need?, count(S) }],
//            foes: [{ kind, at: [dx, dz], hostile, route, hp, level, ally, size }], also: { skill: points }, prep(S), tick(S, dt) }
import * as THREE from 'three';
import { METAL_IDS } from '../allomancy/metals.js';
import { NPC_EVENTS } from '../character/npc.js';

/** Seconds of quiet before the reserves come back on their own, and how fast (of 100, per second). */
const REST = 4, REFILL = 12;
/** How far an enemy can get from the middle of his station (m, to the sides and in all): past it (a steel jump over the houses), back to his place. */
const OUT = [20, 36];
const KEYS = { Digit6: 'prev', Digit7: 'next', Digit8: 'restart', Digit9: 'power', Digit0: 'fold' };

export function createLevel(def, game) {
  const { player, progress, slots, metals, coins, vitals, melee, steel, lockOn, spawn, clear, place, card } = game, ctl = player.ctl;
  const log = [], mem = {}, foes = [], cursors = new Map(), done = new Map();
  let seq = 1, at = 0, power = game.power ?? 'min', time = 0, quiet = 0, passed = false, folded = false, pending = null;
  const totals = { dealt: 0, taken: 0, kills: 0, from: 0, used: new Map() };
  const spots = place.spots, station = () => def.stations[at];

  /** What the goals read. */
  const S = {
    log, mem, foes, game, ctl, spot: () => spots[station().spot ?? at], goals: place.goals ?? {},
    get time() { return time; },
    get power() { return power; },
    all: (type, ok = () => true) => log.filter((e) => e.type === type && ok(e)),
    n: (type, ok) => S.all(type, ok).length,
    casts: (id) => S.n('cast', (e) => e.id === id),
    hits: (ok = () => true) => S.n('hit', (e) => e.mine && ok(e)),
    damage: (ok = () => true) => S.all('hit', (e) => e.mine && ok(e)).reduce((n, e) => n + e.damage, 0),
    alive: () => foes.filter((f) => !f.down && !f.surrendered && !f.ally),
    /** Nobody has seen her yet in this station. */
    get unseen() { return !mem.seen; },
    reached: (goal) => Math.hypot(ctl.position.x - goal.at[0], ctl.position.z - goal.at[2]) < goal.r && Math.abs(ctl.position.y - goal.at[1]) < 1.2,
  };
  const push = (type, data = {}) => {
    log.push({ ...data, type, seq: seq++, t: time, air: !ctl.onFloor, speed: ctl.velocity.length(), vy: ctl.velocity.y });
    if (log.length > 2000) log.splice(0, 500);
  };

  // --- what happens in the game goes to the log ---
  slots.on('cast:start', ({ skill_id }) => { push('cast', { id: skill_id }); totals.used.set(skill_id, (totals.used.get(skill_id) ?? 0) + 1); });
  slots.on('impact', (e) => push('impact', { id: e.skill_id, npc: e.target }));
  NPC_EVENTS.on('hit', (e) => {
    const mine = e.attacker === 'player', foe = e.npc;
    push('hit', { npc: foe, damage: e.damage, kind: e.kind, killed: e.killed, mine, by: mine ? null : e.attacker, marked: foe.playerHurt > 1,
      rioted: foe.rioted, soothed: foe.soothed, disheartened: foe.disheartened, unseen: !mem.seen });
    if (mine) totals.dealt += e.damage;
    if (e.killed) totals.kills++;
  });
  NPC_EVENTS.on('attack:dodge', (e) => push('dodge', { npc: e.npc, perfect: e.perfect }));
  NPC_EVENTS.on('attack:incoming', (e) => push('incoming', { metal: e.metal, tipo: e.tipo }));
  NPC_EVENTS.on('alarm', (e) => push('alarm', { npc: e.npc }));
  vitals.on((e) => {
    if (e.type === 'hurt') { push('hurt', { amount: e.amount }); totals.taken += e.amount; quiet = 0; }
    else if (e.type === 'respawn') pending = () => api.restart();   // (main puts her at the entrance first: after it, back to this station)
  });
  const sources = [[melee.events, (t) => (t === 'hit' ? 'punch' : t === 'hurt' ? 'wound' : t)], ...game.powers.filter(Boolean).map((p) => [p.events, (t) => t])];
  for (const [list] of sources) cursors.set(list, list.at(-1));
  function read() {
    for (const [list, name] of sources) {
      // (from the last one read: the coins trim their list and some powers empty it)
      for (let i = list.lastIndexOf(cursors.get(list)) + 1; i < list.length; i++) push(name(list[i].type), { ...list[i] });
      cursors.set(list, list.at(-1));
    }
    for (const which of ['push', 'pull']) {
      const item = steel.grips[which].target;
      if (item && item !== mem[`grip-${which}`]) push('grip', { which, kind: item.kind, mass: item.mass, label: item.label });
      mem[`grip-${which}`] = item;
    }
  }

  // --- her skills ---
  function learn() {
    const want = { ...def.skills(power), ...station().also };
    for (const id of Object.keys(progress.skills)) if (!(id in want)) delete progress.skills[id];
    Object.assign(progress.skills, want);
    progress.level = Math.max(def.level?.(power) ?? (power === 'max' ? 40 : 10), 1);
    if (def.stats) { progress.stats = { ...def.stats(power) }; }
    const list = [...def.slots, ...Object.keys(station().also ?? {})];
    for (let i = 0; i < 10; i++) progress.slots[i] = list[i] ?? '';
    progress.refresh();
  }

  // --- the enemies of a station ---
  function populate() {
    const st = station(), [x, z] = S.spot().at;
    clear(); foes.length = 0;
    for (const f of typeof st.foes === 'function' ? st.foes(power) : st.foes ?? []) {
      const level = f.level ?? def.foes?.(power, f.kind) ?? (power === 'max' ? 'medio' : 'facil');
      const npc = spawn({ ...f, at: [x + f.at[0], z + f.at[1]], route: f.route?.map(([a, b]) => [x + a, z + b]) ?? (f.hostile || f.kind !== 'soldado' || f.roam ? null : [[x + f.at[0], z + f.at[1]]]) }, level);
      npc.ally = !!f.ally;
      if (f.only) npc.onlyAttack = f.only;   // (FG2: la sala de golpes, un solo ataque por estación)
      if (f.hp) npc.health = npc.maxHealth * f.hp;
      if (f.ally) npc.tame(1e6, { position: ctl.position });
      if (f.face) npc.heading.set(f.face[0], 0, f.face[1]).normalize();
      npc.home = npc.position.clone(); foes.push(npc);
    }
    if (st.alert) for (const f of foes) if (!f.ally) f.alert?.();
  }

  const api = {
    def, S, spots, log,
    get station() { return at; },
    get power() { return power; },
    get passed() { return passed; },
    foes,
    locked: false,
    /** [{ text, have, need, ok }] of this station now. */
    goals: () => station().goals.map((g, i) => {
      const need = g.need ?? 1, have = done.get(at)?.[i] ? need : Math.min(Math.max(Number(g.count(S)) || 0, 0), need);
      return { text: g.text, have, need, ok: have >= need, label: g.label ?? (i ? 'Uso óptimo' : 'Usala') };
    }),
    done: (i) => (done.get(i) ?? []).filter(Boolean).length,
    summary: () => ({ time: time - totals.from, dealt: totals.dealt, taken: totals.taken, kills: totals.kills, used: [...totals.used] }),
    go(i) {
      const to = THREE.MathUtils.clamp(i, 0, def.stations.length - 1);
      at = to; api.restart();
    },
    /** Everything as it was: enemies, crates, reserves, powers ready, her at the entrance of the station. */
    restart() {
      const st = station(), spot = S.spot();
      slots.releaseAll(); lockOn?.release(); coins.collect?.();
      learn(); populate(); place.resetCrates?.();
      slots.resetCooldowns(); for (const p of game.powers) p?.reset?.();
      vitals.dead = false; vitals.health = vitals.maxHealth; vitals.stamina = vitals.max; vitals.exhausted = false; vitals.fixed = false;
      player.revive?.(); player.drive = null;
      const [x, z] = st.from ?? spot.from;
      ctl.position.set(x, (st.fromY ?? spot.y ?? 0) + 0.05, z); ctl.velocity.set(0, 0, 0);
      player.look.set(-0.16, spot.yaw ?? 0, 0);
      metals.stopAll();
      for (const m of METAL_IDS) metals.reserve[m] = metals.maxReserve(m) * (st.reserve ?? 1);
      for (const m of st.burn ?? []) if (!metals.isBurning(m)) metals.toggleBurn(m);
      coins.held = Math.max(coins.held, 200);
      for (const k of Object.keys(mem)) delete mem[k];
      log.length = 0; passed = false; quiet = 0;
      Object.assign(totals, { dealt: 0, taken: 0, kills: 0, from: time, used: new Map() });
      done.delete(at);
      for (const g of Object.values(place.goals ?? {})) g.show(false);
      if (st.goal) place.goals[st.goal].show(true);
      st.prep?.(S);
      card?.show(api);
    },
    setPower(p) { power = p; api.restart(); },
    update(dt) {
      pending?.(); pending = null;
      if (dt <= 0) return;
      time += dt; quiet += dt;
      read();
      const st = station();
      if (!mem.seen && foes.some((f) => !f.ally && !f.down && (f.inCombat || f.mode?.() === 'chase'))) { mem.seen = true; mem.seenAt = time; }   // (FE1: el que dio la alarma te vio, aunque no pelee)
      if (foes.some((f) => f.inCombat)) quiet = Math.min(quiet, REST - 1);
      st.tick?.(S, dt);
      for (const f of foes) if (!f.down) {
        const [x, z] = S.spot().at, dx = f.position.x - x;
        if (Math.abs(dx) > OUT[0] || Math.hypot(dx, f.position.z - z) > OUT[1] || f.position.y < -3) { f.position.copy(f.home); f.velocity.set(0, 0, 0); }
      }
      // the reserves come back between fights: what a power costs shows, but nobody waits to try it again
      if (!st.dry && quiet > REST) for (const m of METAL_IDS) metals.refill(m, REFILL * dt);
      const list = api.goals(), marks = done.get(at) ?? [];
      list.forEach((g, i) => { if (g.ok && !marks[i]) { marks[i] = true; card?.mark(i); } });
      done.set(at, marks);
      if (!passed && list.every((g) => g.ok)) { passed = true; totals.took = time - totals.from; card?.pass(api); }
      card?.update(api);
    },
    fold() { folded = !folded; card?.fold(folded); },
  };
  addEventListener('keydown', (e) => {
    const act = KEYS[e.code];
    if (!act || e.repeat || e.ctrlKey || e.metaKey || slots.blocked || e.target.matches?.('input, textarea')) return;
    if (api.locked && act !== 'restart' && act !== 'fold') return;   // (L92: en un desafío, la estación y el poder no se cambian)
    if (act === 'prev') api.go(at - 1);
    else if (act === 'next') api.go(at + 1);
    else if (act === 'restart') api.restart();
    else if (act === 'power') api.setPower(power === 'max' ? 'min' : 'max');
    else api.fold();
  });
  return api;
}
