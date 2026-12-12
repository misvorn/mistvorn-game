// Las habilidades de bronce (L38, L71, L82; plan v2): leer al enemigo. Quemar bronce ya hace sentir los pulsos (senses.js);
// además, cerca (el alcance del bronce), arriba de la cabeza de cada alomántico que quema algo dice qué quema (a través de
// las paredes). Una nube de cobre corta lo que el bronce ve adentro (el que está en ella no se reconoce ni se lee).
// - Pulso: reconoce (npc.recognize, 30 s) a todos los NPC a 40 m: el cartel dice tipo, nivel y los metales que quema.
//   No baja resistencia.
// - Sondeo: reconoce al que tenés en la mira (40 m) y le baja 30 % la resistencia alomántica 60 s.
// - Sentir el golpe (pasiva, con bronce encendido): si un ataque sale de más de 20 m (L75, 'attack:incoming'), una flecha
//   en el borde de la pantalla muestra de dónde viene, del color del metal del ataque o blanca si no lleva metal.
//   (Placeholder DOM hasta LG9.)
// - Leer reservas (pasiva, con bronce encendido): en el cartel de los alománticos que ves, cuánto les queda de cada metal
//   que queman y en cuántos segundos se les acaba.
// - Latido compartido: 60 s en que lo que reconociste lo ven también tus aliados (party.js, L74): npc.recognize 60 s y
//   queda en `shared`. El gesto lo pone F20 con cast:start; los efectos, G19.
//   const bronzeSkills = createBronzeSkills({ player, camera, scene, senses, slots, allomancy, progress, party, targets, now });
//   cada cuadro: bronzeSkills.update()
import * as THREE from 'three';
import { METALS } from './metals.js';
import { skillStat } from '../progression/skill-stats.js';
import { bronzeRange, emitsPulses } from './senses.js';
import { DIFFICULTY, NPC_EVENTS } from '../character/npc.js';
import { KINDS } from '../character/allomancer.js';

export const BRONZE = {
  PULSE_RANGE: 40, RECOGNIZE: 30, PROBE_RANGE: 40, PROBE_CUT: 0.3, PROBE_TIME: 60, SHARE_TIME: 60, ARROW_TIME: 1.6,
};
const capital = (k) => k.charAt(0).toUpperCase() + k.slice(1);

export function createBronzeSkills({ player, camera, scene, senses, slots, allomancy, progress = null, party = null, aim = null, targets = () => [], now }) {
  const B = BRONZE, events = [], labels = new Map(), shared = new Map();
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));
  const body = () => player.ctl.position;
  const burning = () => allomancy.isBurning('bronze');
  const passive = (id) => !!progress && progress.skillLevel(id) >= 1 && burning();
  const inCloud = (n) => senses.clouds.some((c) => c.position.distanceTo(n.position) <= c.radius);
  const emits = (n) => emitsPulses(n, senses.clouds);
  const near = (n) => n.position.distanceTo(body()) <= bronzeRange(allomancy.strength('bronze'));
  const live = (radius) => targets().filter((n) => !n.down && !party?.isMember(n) && n.position.distanceTo(body()) <= radius);

  const done = (id) => { events.push({ type: id }); slots.emit('cast:hit', id); return true; };
  slots.handle('bronze_pulse', { press: () => {
    const hit = live(B.PULSE_RANGE).filter((n) => !inCloud(n) && n.recognize?.(B.RECOGNIZE * scale('bronze_pulse'), 'jugador'));
    events.push({ type: 'pulseCount', count: hit.length });
    return done('bronze_pulse');
  } });
  const aimed = () => aim?.take(B.PROBE_RANGE, (n) => !inCloud(n)) ?? null;   // (the one marked on screen: aim.js)
  slots.handle('bronze_probe', { press: () => {
    const n = aimed();
    if (!n) return false;
    n.recognize(B.RECOGNIZE, 'jugador'); n.cutResistance(B.PROBE_CUT, B.PROBE_TIME * scale('bronze_probe'));
    events.push({ type: 'probed', npc: n });
    return done('bronze_probe');
  } });
  slots.handle('bronze_heartbeat', { press: () => {
    const time = B.SHARE_TIME * scale('bronze_heartbeat'), who = party ? party.members().filter((m) => m.kind !== 'player') : [];
    const seen = targets().filter((n) => n.recognized && !n.down);
    for (const n of seen) { n.recognize(time, 'grupo'); shared.set(n, now() + time); }
    events.push({ type: 'shared', count: seen.length, with: who.length });
    return done('bronze_heartbeat');
  } });

  // Sentir el golpe: la flecha en el borde de la pantalla
  const arrow = typeof document === 'undefined' ? null : Object.assign(document.createElement('div'), { id: 'bronze-warning' });
  if (arrow) {
    Object.assign(arrow.style, { position: 'fixed', left: '50%', top: '50%', width: '0', height: '0', pointerEvents: 'none', zIndex: 20, display: 'none',
      borderLeft: '14px solid transparent', borderRight: '14px solid transparent', borderBottom: '34px solid #fff', filter: 'drop-shadow(0 0 4px #000)' });
    document.body.appendChild(arrow);
  }
  let arrowUntil = -1;
  let ownArrow = false, ownReserves = false, ownTags = false;   // (G24: los efectos de vfx.js dibujan la flecha y las reservas)
  NPC_EVENTS.on('attack:incoming', (e) => {
    if (!passive('bronze_warning')) return;
    const fwd = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
    const angle = Math.atan2(e.dir.x * right.x + e.dir.z * right.z, e.dir.x * fwd.x + e.dir.z * fwd.z);
    const color = e.metal && METALS[e.metal] ? new THREE.Color().setRGB(...METALS[e.metal].color).lerp(new THREE.Color(1, 1, 1), 0.2).getStyle() : '#ffffff';
    arrowUntil = now() + B.ARROW_TIME;
    events.push({ type: 'warning', angle, metal: e.metal, tipo: e.tipo, color, npc: e.npc });   // (G24: npc, para los pulsos con su silueta)
    if (arrow && !ownArrow) { arrow.style.display = 'block'; arrow.style.borderBottomColor = color; arrow.style.transform = `translate(-14px, -40vh) rotate(${angle}rad)`; arrow.style.transformOrigin = '14px 40vh'; }
  });

  /** El cartel: tipo y nivel si está reconocido, qué metales quema y (Leer reservas) cuánto le queda. */
  function lines(n) {
    const recognized = n.recognized && !inCloud(n), close = n.allomancy && near(n) && emits(n);
    if (!recognized && !close) return [];
    const out = [];
    if (recognized) out.push(`${KINDS[n.kind]?.name ?? capital(String(n.kind ?? 'enemigo'))} · ${DIFFICULTY[n.level]?.name ?? 'Medio'}${shared.has(n) ? ' · grupo' : ''}`);
    const metals = (n.burning ?? []).filter((m) => recognized || m !== 'copper');
    if (metals.length) out.push(metals.map((m) => METALS[m].label).join(' · '));
    if (metals.length && n.allomancy && passive('bronze_reserves') && !ownReserves) {
      out.push(metals.map((m) => {
        const r = n.allomancy.reserve[m], max = n.allomancy.maxReserve(m), rate = n.allomancy.state[m] === 2 ? METALS[m].flare : METALS[m].burn;
        return `${METALS[m].label} ${Math.round(100 * r / max)} % (${Math.ceil(r / Math.max(rate, 0.01))} s)`;
      }).join(' · '));
    }
    return out;
  }
  /** G24: lo que el cartel muestra, sin texto (para vfx.js): si lo reconociste, qué metales le ves, dificultad y si es jefe. */
  function info(n) {
    const recognized = !!n.recognized && !inCloud(n);
    return { recognized, metals: (n.burning ?? []).filter((m) => METALS[m] && (recognized || m !== 'copper')), level: n.level ?? 'medio', boss: !!n.boss, group: shared.has(n) };
  }
  function label(npc, text) {
    let l = labels.get(npc);
    if (!l) { l = tag(scene); labels.set(npc, l); }
    l.sprite.visible = !ownTags;   // (G24: vfx.js lo dibuja con los metales y las estrellas)
    l.sprite.position.set(npc.position.x, npc.position.y + 3.2, npc.position.z);
    if (text !== l.text) l.draw(l.text = text);
  }
  return {
    events, BRONZE, labels, shared,
    /** F34: tu gente, para el Latido (vfx.js). */
    companions: () => (party ? party.members().filter((m) => m.kind !== 'player' && m.ref?.position).map((m) => m.ref) : []),
    get arrow() { return now() < arrowUntil; },
    /** G24: vfx.js dibuja la flecha (Sentir el golpe) y las reservas (Leer reservas); la lógica deja de hacerlo. */
    set ownArrow(v) { ownArrow = v; },
    set ownReserves(v) { ownReserves = v; },
    /** G24: vfx.js dibuja el cartel (metales y estrellas, sin texto); el de texto queda oculto pero se sigue llenando. */
    set ownTags(v) { ownTags = v; },
    info,
    /** G24: si Leer reservas está activa (aprendida y con bronce encendido). */
    get readsReserves() { return passive('bronze_reserves'); },
    update() {
      const seen = new Set();
      for (const n of targets()) {
        if (n.down || party?.isMember(n)) continue;
        const l = lines(n);
        if (!l.length) continue;
        seen.add(n); label(n, l.join('\n'));
      }
      for (const [n, u] of shared) if (now() >= u || n.down) shared.delete(n);
      for (const [n, l] of labels) if (!seen.has(n)) { l.dispose(); labels.delete(n); }
      if (arrow && now() >= arrowUntil) arrow.style.display = 'none';
    },
  };
}

/** Un cartel que se ve a través de las paredes, del color del bronce (como el de los estados de npc.js). */
function tag(scene) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 128;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(4.2, 0.84, 1); sprite.renderOrder = 12; scene.add(sprite);
  const color = new THREE.Color().setRGB(...METALS.bronze.color).lerp(new THREE.Color(1, 1, 1), 0.3).getStyle();
  return {
    sprite, text: '',
    draw(text) {
      g.clearRect(0, 0, 640, 128);
      g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6;
      const rows = text.split('\n');
      rows.forEach((row, i) => {
        const y = 128 - 22 - (rows.length - 1 - i) * 34;   // (la última línea abajo, así el cartel crece hacia arriba)
        g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(row, 320, y); g.fillStyle = color; g.fillText(row, 320, y);
      });
      tex.needsUpdate = true;
    },
    dispose() { scene.remove(sprite); tex.dispose(); sprite.material.dispose(); },
  };
}
