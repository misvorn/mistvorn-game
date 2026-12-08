// Las habilidades de bronce (L38), migradas de Godot tal como estaban (scripts/allomancy/bronze_powers.gd; constantes de
// skill_tree.gd): leer al enemigo. Quemar bronce ya hace sentir los pulsos (senses.js); además, cerca (el alcance del
// bronce) o con el Pulso, arriba de la cabeza de cada alomántico que quema algo dice qué quema (a través de las paredes).
// Cada nivel del poder dura un 15 % más (como el cinc):
// - Pulso: 6 s en que ves, a 40 m, lo que quema cada alomántico (aunque no quemes bronce; "◆" de lejos). A los que
//   están en una nube de cobre no los sentís.
// - Anticipar (pasiva, con bronce): medio segundo antes de que un alomántico que sentís use un poder (su recarga,
//   allomancer.js powerIn), un pulso amarillo sobre él.
// - Ritmo (pasiva, con bronce): pegarle desde ese aviso hasta 0,4 s después de su golpe es un crítico (×2).
// - Cazar: 20 s; a los alománticos a 15 m se les apaga el cobre (ves a los que tapaban) y los de 60 m salen en la
//   brújula y el minimapa (city-map.js marks).
// - Resonancia (pasiva, con bronce): +25 % a los golpes a un alomántico que sentís quemar metales.
// - Contrapulso: a los alománticos a 12 m (no tu domado) se les apagan todos los metales 4 s y trastabillan (0,4 s).
// Ritmo y Resonancia pasan por npc.takeHit (PLAYER_AURA.strikeBonus, multiplicado con el del cobre, como player.gd).
// Sin el Lord Legislador ni avisos en pantalla ("Pulso: 3 alománticos"). El gesto lo pone F20 con cast:start; los
// efectos, G19.
//   const bronzeSkills = createBronzeSkills({ player, scene, senses, slots, progress, allomancy, targets, now });
//   cada cuadro: bronzeSkills.update()
import * as THREE from 'three';
import { PLAYER_AURA } from '../character/npc.js';
import { METALS, METAL_IDS } from './metals.js';
import { bronzeRange, emitsPulses } from './senses.js';

export const BRONZE = {
  PER_LEVEL: 0.15, FORESEE_LEAD: 0.5, CRIT: 2, PULSE_TIME: 6, PULSE_RANGE: 80, RHYTHM_WINDOW: 0.4,
  HUNT_TIME: 20, HUNT_RADIUS: 15, HUNT_RANGE: 60, RESONANCE: 1.25, COUNTER_TIME: 4, COUNTER_RADIUS: 12, COUNTER_STUN: 0.4,
};

export function createBronzeSkills({ player, scene, senses, slots, progress, allomancy, targets = () => [], now }) {
  const B = BRONZE, events = [], labels = new Map(), warned = new Set(), rhythmUntil = new Map();
  let pulseUntil = -1, huntUntil = -1;
  const scale = (id) => 1 + B.PER_LEVEL * Math.max(progress.skillLevel(id) - 1, 0);
  const body = () => player.ctl.position;
  /** Los alománticos vivos a `radius` m. */
  const allomancers = (radius) => targets().filter((n) => n.allomancy && !n.down && n.position.distanceTo(body()) <= radius);
  const passive = (id) => progress.skillLevel(id) >= 1 && allomancy.isBurning('bronze');
  const emits = (n) => emitsPulses(n, senses.clouds);
  const near = (n) => n.position.distanceTo(body()) <= bronzeRange(allomancy.strength('bronze'));
  const hunting = () => now() < huntUntil;

  const baseBonus = PLAYER_AURA.strikeBonus;   // (el cobre)
  /** strike_bonus: Ritmo (crítico en la ventana de Anticipar) y Resonancia (+25 % al que sentís). */
  PLAYER_AURA.strikeBonus = (npc) => {
    let m = baseBonus(npc);
    if (passive('bronze_rhythm') && now() < (rhythmUntil.get(npc) ?? -1)) {
      rhythmUntil.delete(npc); events.push({ type: 'rhythm', target: npc }); m *= B.CRIT;
    }
    if (passive('bronze_resonance') && npc.allomancy && emits(npc) && near(npc)) m *= B.RESONANCE;
    return m;
  };

  const done = (id) => { events.push({ type: id }); slots.emit('cast:hit', id); return true; };
  slots.handle('bronze_pulse', { press: () => {
    pulseUntil = now() + B.PULSE_TIME * scale('bronze_pulse');
    events.push({ type: 'pulseCount', count: allomancers(B.PULSE_RANGE).filter(emits).length });
    return done('bronze_pulse');
  } });
  slots.handle('bronze_hunt', { press: () => {
    const time = B.HUNT_TIME * scale('bronze_hunt');
    let count = 0;
    for (const n of allomancers(B.HUNT_RADIUS)) { if (n.allomancy.isBurning('copper')) count++; n.allomancy.drain(['copper'], time); }
    huntUntil = now() + time;
    events.push({ type: 'huntCount', clouds: count });
    return done('bronze_hunt');
  } });
  slots.handle('bronze_counter', { press: () => {
    const time = B.COUNTER_TIME * scale('bronze_counter');
    let count = 0;
    for (const n of allomancers(B.COUNTER_RADIUS)) {
      if (n.tamed) continue;
      n.allomancy.drain(METAL_IDS, time); n.stun(B.COUNTER_STUN, body()); count++;
    }
    events.push({ type: 'counterCount', count });
    return done('bronze_counter');
  } });

  /** Arriba de la cabeza, qué metales quema (_show_metals); de lejos (el Pulso), con "◆". */
  function label(npc, far) {
    let l = labels.get(npc);
    if (!l) { l = tag(scene); labels.set(npc, l); }
    l.sprite.position.set(npc.position.x, npc.position.y + 3, npc.position.z);
    const text = (far ? '◆ ' : '') + npc.burning.filter((m) => m !== 'copper').map((m) => METALS[m].label).join(' · ');
    if (text !== l.text) l.draw(l.text = text);
  }
  /** Anticipar (_foresee): medio segundo antes de su poder, el aviso; abre la ventana del Ritmo. */
  function foresee(npc) {
    const left = npc.powerIn?.() ?? Infinity, soon = left > 0 && left <= B.FORESEE_LEAD;
    if (soon && !warned.has(npc)) {
      warned.add(npc);
      senses.warn(npc.position);
      events.push({ type: 'foresee', target: npc });
      rhythmUntil.set(npc, now() + B.FORESEE_LEAD + B.RHYTHM_WINDOW);
    } else if (!soon) warned.delete(npc);
  }

  return {
    events, BRONZE, labels,
    get pulsing() { return now() < pulseUntil; },
    get hunting() { return hunting(); },
    /** Los que marca Cazar (para la brújula y el minimapa). */
    tracked: () => (hunting() ? allomancers(B.HUNT_RANGE).map((n) => n.position) : []),
    update() {
      const burning = allomancy.isBurning('bronze'), pulsing = now() < pulseUntil, foreseeing = passive('bronze_foresee');
      const seen = new Set();
      if (burning || pulsing) {
        for (const n of targets()) {
          if (!n.allomancy || n.down || !emits(n)) continue;
          const close = burning && near(n);
          if (!close && !(pulsing && n.position.distanceTo(body()) <= B.PULSE_RANGE)) continue;
          seen.add(n);
          label(n, !close);
          if (foreseeing && close) foresee(n);
        }
      }
      for (const [n, l] of labels) if (!seen.has(n)) { l.dispose(); labels.delete(n); }
    },
  };
}

/** Un cartel que se ve a través de las paredes, del color del bronce (como el de los estados de npc.js). */
function tag(scene) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 48;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(3.4, 0.32, 1); sprite.renderOrder = 12; scene.add(sprite);
  const color = new THREE.Color().setRGB(...METALS.bronze.color).lerp(new THREE.Color(1, 1, 1), 0.3).getStyle();
  return {
    sprite, text: '',
    draw(text) {
      g.clearRect(0, 0, 512, 48);
      g.font = 'bold 28px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(text, 256, 24);
      g.fillStyle = color; g.fillText(text, 256, 24);
      tex.needsUpdate = true;
    },
    dispose() { scene.remove(sprite); tex.dispose(); sprite.material.dispose(); },
  };
}
