// Las habilidades de cinc (L83; plan v2, docs/habilidades/PLAN_V2.md): encender y controlar emociones. El cinc que
// quemás de siempre (emotions.js) sigue igual; estas son las activas. Cada una afecta al NPC con la resistencia
// alomántica (resistance.js, L70): le alarga el casteo y, si supera tu nivel, a veces lo resiste.
// Cargas de cinc: Provocar, Discordia y Contagio dejan 1 en el blanco (máx. 3, 20 s cada una, solo de cinc).
// - Provocar: enardece a los enemigos a 20 m 6 s; ahí vienen a pegarte a vos. 1 carga en cada uno.
// - Discordia: un toque, en el NPC de la mira. Barra de 3 s (más larga con su resistencia); se corta si lo perdés de vista
//   o si te hieren. Si sale, queda "Controlado" 10 s: pelea contra el enemigo que tenga más cerca y, sin otro, se queda
//   quieto. 1 carga.
// - Contagio: la emoción que tiene el NPC de la mira (enardecido, aplacado, desalentado, huyendo) se le pega a los que
//   tenga a 12 m, 8 s. 1 carga en el de la mira. Sin emoción no hace nada.
// - Arenga: vos y los tuyos (party.js, L74) a 15 m: +25 % de daño e inmunes a las emociones enemigas 10 s.
// - Estallido: el NPC de la mira con 3 cargas explota: 6 m, daño y enardece a los enemigos de alrededor. Gasta las cargas.
// Sin efectos propios todavía (placeholder DOM; el gesto lo pone F19 con cast:start, los efectos LG7).
//   const zincSkills = createZincSkills({ camera, slots, player, melee, vitals, party, progress, targets, now });
//   cada cuadro: zincSkills.update(dt)
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';
import { casteoContra, resiste } from './resistance.js';

export const ZINC = {
  RANGE: 25, AIM_CONE: THREE.MathUtils.degToRad(9), KEEP_CONE: THREE.MathUtils.degToRad(25),
  CHARGES_MAX: 3, CHARGE_TIME: 20,
  PROVOKE_RADIUS: 20, PROVOKE_TIME: 6,
  DISCORD_CAST: 3, DISCORD_TIME: 10,
  CONTAGION_RADIUS: 12, CONTAGION_TIME: 8,
  RALLY_RADIUS: 15, RALLY_TIME: 10, RALLY_DAMAGE: 1.25,
  BURST_RADIUS: 6, BURST_DAMAGE: 30, BURST_RIOT: 4,
};
const capital = (k) => k.charAt(0).toUpperCase() + k.slice(1);

export function createZincSkills({ camera, slots, player, melee = null, vitals = null, party = null, progress = null, aim = null, targets = () => [], now }) {
  const Z = ZINC, events = [], charges = new Map(), rally = { until: -1, allies: new Map() };
  let cast = null;
  const ctl = player.ctl, scale = (id) => skillStat(id, 'power', slots.levelOf(id));
  const caster = () => ({ level: progress?.level ?? 1 });
  const mine = (n) => !!party?.isMember(n);
  const foes = (center, radius) => targets().filter((n) => !n.down && !mine(n) && n.position.distanceTo(center) <= radius);
  const done = (id, target = null) => {
    events.push({ type: id, target });
    slots.emit('cast:hit', id);
    if (target) slots.emit('impact', id, { target, damage: 0 });
    return true;
  };

  /** El NPC más cerca de la mira, hasta `range` m dentro de un cono `cone` (_aim_npc). */
  function aimNpc(range = Z.RANGE, cone = Z.AIM_CONE) {
    const taken = aim?.take(range, (n) => !mine(n));   // F34: the one marked on screen (aim.js)
    if (taken) return taken;
    const dir = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3();
    let best = null, bestA = cone;
    for (const n of targets()) {
      if (n.down || mine(n) || n.position.distanceTo(ctl.position) > range) continue;
      const a = dir.angleTo(to.copy(n.position).setY(n.position.y + 1).sub(camera.position));
      if (a < bestA) { best = n; bestA = a; }
    }
    return best;
  }
  const chargesOf = (n) => { const c = charges.get(n); return c && now() < c.until ? c.n : 0; };
  function addCharge(n) {
    charges.set(n, { n: Math.min(chargesOf(n) + 1, Z.CHARGES_MAX), until: now() + Z.CHARGE_TIME });
    events.push({ type: 'charge', npc: n, count: charges.get(n).n });
  }
  /** True si la emoción pega: la resistencia a veces la frena (lo avisa como evento). */
  const lands = (n) => {
    if (resiste(n, caster())) { events.push({ type: 'resisted', npc: n }); return false; }
    return true;
  };

  slots.handle('zinc_provoke', { press: () => {
    const time = Z.PROVOKE_TIME * scale('zinc_provoke');
    const hit = foes(ctl.position, Z.PROVOKE_RADIUS).filter((n) => lands(n) && n.riot(time));
    for (const n of hit) { n.alert?.(); addCharge(n); }
    events.push({ type: 'provoked', count: hit.length });
    return done('zinc_provoke');
  } });

  // --- Discordia: barra de 3 s ---
  const bar = typeof document === 'undefined' ? null : Object.assign(document.createElement('div'), { id: 'zinc-cast' });
  if (bar) {
    Object.assign(bar.style, { position: 'fixed', left: '50%', bottom: '24vh', width: '220px', height: '10px', transform: 'translateX(-50%)', background: 'rgba(0,0,0,0.6)',
      border: '1px solid #c8a0b8', pointerEvents: 'none', zIndex: 20, display: 'none' });
    bar.innerHTML = '<div style="height:100%;width:0;background:#e07ad0"></div>';
    document.body.appendChild(bar);
  }
  const stopCast = (why) => { if (!cast) return; events.push({ type: 'discordCancel', why, npc: cast.npc }); cast = null; if (bar) bar.style.display = 'none'; };
  slots.handle('zinc_discord', { press: () => {
    const n = aimNpc();
    if (!n || cast) return false;
    cast = { npc: n, t: 0, dur: casteoContra(n, Z.DISCORD_CAST) };
    events.push({ type: 'discordStart', npc: n, dur: cast.dur });
    if (bar) bar.style.display = 'block';
    return done('zinc_discord');
  } });
  vitals?.on?.((e) => { if (e.type === 'hurt') stopCast('hurt'); });
  function updateCast(dt) {
    if (!cast) return;
    const n = cast.npc, dir = camera.getWorldDirection(new THREE.Vector3());
    const seen = !n.down && n.position.distanceTo(ctl.position) <= Z.RANGE * 1.3
      && dir.angleTo(new THREE.Vector3().copy(n.position).setY(n.position.y + 1).sub(camera.position)) <= Z.KEEP_CONE;
    if (!seen) { stopCast('lost'); return; }
    cast.t += dt;
    if (bar) bar.firstChild.style.width = `${Math.min(cast.t / cast.dur, 1) * 100}%`;
    if (cast.t < cast.dur) return;
    cast = null; if (bar) bar.style.display = 'none';
    if (lands(n) && n.control(Z.DISCORD_TIME * scale('zinc_discord'))) { addCharge(n); events.push({ type: 'controlled', npc: n }); slots.emit('impact', 'zinc_discord', { target: n, damage: 0 }); }
  }

  // --- Contagio ---
  slots.handle('zinc_contagion', { press: () => {
    const src = aimNpc();
    const mood = src && ['rioted', 'soothed', 'disheartened', 'panicked'].find((m) => src[m]);
    if (!mood) return false;
    const time = Z.CONTAGION_TIME * scale('zinc_contagion');
    const spread = foes(src.position, Z.CONTAGION_RADIUS).filter((n) => n !== src && lands(n) && ({
      rioted: () => n.riot(time), soothed: () => n.soothe(time), disheartened: () => n.dishearten(time), panicked: () => n.panic(time, ctl.position),
    })[mood]());
    addCharge(src);
    events.push({ type: 'contagion', mood, count: spread.length, npcs: spread });
    return done('zinc_contagion', src);
  } });

  // --- Arenga ---
  const baseFury = melee?.fury;
  if (melee) melee.fury = () => (now() < rally.until ? Z.RALLY_DAMAGE : 1) * baseFury();
  slots.handle('zinc_rally', { press: () => {
    const time = Z.RALLY_TIME * scale('zinc_rally');
    rally.until = now() + time;
    const crew = party ? party.near(ctl.position, Z.RALLY_RADIUS).filter((m) => m.kind !== 'player') : [];
    for (const m of crew) {
      const n = m.ref;
      if (n?.power === undefined) continue;
      const have = rally.allies.get(n);
      if (have) have.until = now() + time;
      else { rally.allies.set(n, { base: n.power, until: now() + time }); n.power *= Z.RALLY_DAMAGE; }
    }
    events.push({ type: 'rally', count: crew.length + 1 });
    return done('zinc_rally');
  } });
  function updateRally() {
    for (const [n, r] of rally.allies) {
      if (now() >= r.until || n.down) { n.power = r.base; rally.allies.delete(n); continue; }
      n.clearMoods?.();
    }
  }

  // --- Estallido ---
  slots.handle('zinc_burst', { press: () => {
    const n = aimNpc();
    if (!n || chargesOf(n) < Z.CHARGES_MAX) return false;
    const at = n.position.clone(), dmg = Z.BURST_DAMAGE * skillStat('zinc_burst', 'damage', slots.levelOf('zinc_burst'));
    const near = foes(at, Z.BURST_RADIUS);
    for (const f of near) {
      f.takeHit(new THREE.Vector3(f.position.x - at.x, 0.6, f.position.z - at.z).normalize().multiplyScalar(f === n ? 0 : 6), dmg * (f === n ? 1 : 0.6), 'player');
      f.riot?.(Z.BURST_RIOT);
    }
    charges.delete(n);
    events.push({ type: 'burst', at, count: near.length });
    return done('zinc_burst', n);
  } });

  // el aviso de cargas (provisorio hasta LG7)
  const badge = typeof document === 'undefined' ? null : Object.assign(document.createElement('div'), { id: 'zinc-badge' });
  if (badge) {
    Object.assign(badge.style, { position: 'fixed', left: '50%', top: '86px', transform: 'translateX(-50%)', color: '#f0b8e8', font: 'bold 13px Georgia, serif',
      textShadow: '0 0 3px #000', pointerEvents: 'none', zIndex: 20, display: 'none', textAlign: 'center', whiteSpace: 'pre' });
    document.body.appendChild(badge);
  }
  let shown = '';
  return {
    events, ZINC, charges: chargesOf,
    /** Borra las cargas (para las pruebas; en el juego se van solas a los 20 s o al morir). */
    reset() { charges.clear(); events.length = 0; },
    get casting() { return !!cast; },
    get rallied() { return now() < rally.until; },
    update(dt = 0) {
      updateCast(dt); updateRally();
      for (const [n, c] of charges) if (now() >= c.until || n.down) charges.delete(n);
      if (!badge) return;
      const text = [...charges].map(([n, c]) => `${capital(String(n.kind ?? 'enemigo'))} ${'●'.repeat(c.n)}${'○'.repeat(Z.CHARGES_MAX - c.n)}`).join('\n');
      if (text !== shown) { shown = text; badge.textContent = text; badge.style.display = text ? 'block' : 'none'; }
    },
  };
}
