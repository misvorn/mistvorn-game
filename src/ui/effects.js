// Efectos que te afectan (L22), migrados de Godot tal como estaban (player.gd active_effects): la lista que la barra
// inferior dibuja como íconos encima de las habilidades, como los efectos del LoL (ability-bar.js, de
// ability_hud.gd _draw_effects). Cada uno: { id, name, buff, left, total, metal }; left = -1 si no tiene tiempo.
// `skills()`: los de las habilidades (F34: Arenga, Frenesí, Postergar y Contragolpe). Por ahora: arrastre de peltre, aplacado y sin aliento. Enardecido (`allomancy.rioted`) y encandilado (`senses.blinded`)
// aparecen solos cuando esa lógica exista; los de las habilidades (Furia, Foco, Escudo…), cuando tengan lógica.
//   const effects = createEffects({ allomancy, senses, vitals });   effects.list()
import { DRAG_TIME } from '../allomancy/senses.js';

export function createEffects({ allomancy, senses = null, vitals = null, skills = () => [] }) {
  return {
    list() {
      const out = [];
      if (senses?.drag > 0) out.push({ id: 'drag', name: 'Arrastre de peltre', buff: false, left: senses.drag, total: DRAG_TIME, metal: 'pewter' });
      if (allomancy.flareBlocked) out.push({ id: 'soothed', name: 'Aplacado', buff: false, left: -1, total: 0, metal: 'brass' });
      if (allomancy.rioted) out.push({ id: 'rioted', name: 'Enardecido', buff: false, left: -1, total: 0, metal: 'zinc' });
      if (senses?.blinded > 0) out.push({ id: 'blinded', name: 'Encandilado', buff: false, left: -1, total: 0, metal: 'tin' });
      if (vitals?.exhausted) out.push({ id: 'exhausted', name: 'Sin aliento', buff: false, left: -1, total: 0, metal: 'pewter' });
      return out.concat(skills());
    },
  };
}
