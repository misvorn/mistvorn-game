// Las habilidades de bronce (L38, L71), migradas de Godot (scripts/allomancy/bronze_powers.gd; constantes de skill_tree.gd):
// leer al enemigo. Quemar bronce ya hace sentir los pulsos (senses.js); además, cerca (el alcance del bronce) o con el
// Pulso, arriba de la cabeza de cada alomántico que quema algo dice qué quema (a través de las paredes). Cada nivel del
// poder dura un 15 % más:
// - Pulso: 6 s en que ves, a 80 m, lo que quema cada alomántico (aunque no quemes bronce; "◆" de lejos). A los que
//   están en una nube de cobre no los sentís.
// L71: Anticipar, Ritmo, Cazar, Resonancia y Contrapulso se retiraron (plan v2); el Pulso se rediseña en L82 (reconoce tipo,
// metales y nivel) junto con Sondeo, Sentir el golpe, Leer reservas y Latido compartido.
// Sin avisos en pantalla ("Pulso: 3 alománticos"). El gesto lo pone F20 con cast:start; los efectos, G19.
//   const bronzeSkills = createBronzeSkills({ player, scene, senses, slots, allomancy, targets, now });
//   cada cuadro: bronzeSkills.update()
import * as THREE from 'three';
import { METALS } from './metals.js';
import { skillStat } from '../progression/skill-stats.js';
import { bronzeRange, emitsPulses } from './senses.js';

export const BRONZE = {
  PULSE_TIME: 6, PULSE_RANGE: 80,
};

export function createBronzeSkills({ player, scene, senses, slots, allomancy, targets = () => [], now }) {
  const B = BRONZE, events = [], labels = new Map();
  let pulseUntil = -1;
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));
  const body = () => player.ctl.position;
  /** Los alománticos vivos a `radius` m. */
  const allomancers = (radius) => targets().filter((n) => n.allomancy && !n.down && n.position.distanceTo(body()) <= radius);
  const emits = (n) => emitsPulses(n, senses.clouds);
  const near = (n) => n.position.distanceTo(body()) <= bronzeRange(allomancy.strength('bronze'));

  const done = (id) => { events.push({ type: id }); slots.emit('cast:hit', id); return true; };
  slots.handle('bronze_pulse', { press: () => {
    pulseUntil = now() + B.PULSE_TIME * scale('bronze_pulse');
    events.push({ type: 'pulseCount', count: allomancers(B.PULSE_RANGE).filter(emits).length });
    return done('bronze_pulse');
  } });
  /** Arriba de la cabeza, qué metales quema (_show_metals); de lejos (el Pulso), con "◆". */
  function label(npc, far) {
    let l = labels.get(npc);
    if (!l) { l = tag(scene); labels.set(npc, l); }
    l.sprite.position.set(npc.position.x, npc.position.y + 3, npc.position.z);
    const text = (far ? '◆ ' : '') + npc.burning.filter((m) => m !== 'copper').map((m) => METALS[m].label).join(' · ');
    if (text !== l.text) l.draw(l.text = text);
  }
  return {
    events, BRONZE, labels,
    get pulsing() { return now() < pulseUntil; },
    update() {
      const burning = allomancy.isBurning('bronze'), pulsing = now() < pulseUntil;
      const seen = new Set();
      if (burning || pulsing) {
        for (const n of targets()) {
          if (!n.allomancy || n.down || !emits(n)) continue;
          const close = burning && near(n);
          if (!close && !(pulsing && n.position.distanceTo(body()) <= B.PULSE_RANGE)) continue;
          seen.add(n);
          label(n, !close);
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
