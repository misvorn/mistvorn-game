// Que el monigote se lea en movimiento (tareas E1 a E4 del plan): contorno y borde de luz, sombra de contacto, estelas,
// polvo y viñeta de velocidad. Es un solo enganche en player.js; cada pieza vive en su archivo y es chica.
//   const fx = createReadable({ scene, camera, man, ctl, allomancy });   cada cuadro, después de man.update: fx.update(dt)
//   ?legible=0   lo apaga todo (para comparar antes y después)
// Nada acá toca la física ni el monigote: solo lee `ctl` (posición, velocidad, piso) y las articulaciones de `man`.
import { flags } from '../flags.js';
import { createSilhouette } from './silhouette.js';
import { createContactShadow } from './contact-shadow.js';

export function createReadable({ scene, camera, man, ctl, allomancy = () => null }) {
  if (flags.get('legible') === '0') return { update() {}, dispose() {} };
  const parts = [createSilhouette(man), createContactShadow({ scene, man, ctl })];
  return {
    update(dt) { for (const p of parts) p.update?.(dt); },
    dispose() { for (const p of parts) p.dispose?.(); },
  };
}
