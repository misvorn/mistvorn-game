// Los metales y las reglas de la alomancia que comparten el jugador y los PNJ (de allomancy.gd y metals.gd).
// Acá solo hay datos y cuentas, sin escena ni teclado: las reservas viven en allomancy.js, las teclas en metal-keys.js
// y la lista de la pantalla en ui/metal-list.js. Empujar y tirar de verdad (las anclas, las monedas, el registro de
// metales) llega con la W17 y la W18; pushPull ya está portado para que esas tareas solo tengan que llamarlo.
//   import { METALS, METAL_IDS, FLARE_STRENGTH, pushPull } from './metals.js';

export const OFF = 0, BURN = 1, FLARE = 2;
export const FLARE_STRENGTH = 2;

/** label, tecla, color, reserva máxima y consumo por segundo al quemar y al avivar (Allomancy.METALS de Godot).
 *  Son los 8 metales que se usan, en el orden de la tabla alomántica y de la lista de la pantalla: F1 a F8 (L25). Ritmos: pasivos casi
 *  permanentes (5-7 min) y de combate ~100 s (20-25 s avivando).
 *  El atium está PAUSADO por decisión de Fabrizio (4/12/2026; docs/ATIUM_PAUSADO.md en fabri/integracion): no se
 *  usa y no hay que agregarlo. Sus valores de Godot, solo como registro: max 30, 2/s y 4/s. */
export const METALS = {
  steel: { label: 'Acero', key: 'F1', color: [0.35, 0.6, 1.0], max: 100, burn: 1.0, flare: 5.0 },
  iron: { label: 'Hierro', key: 'F2', color: [0.62, 0.66, 0.75], max: 100, burn: 1.0, flare: 5.0 },
  pewter: { label: 'Peltre', key: 'F3', color: [0.95, 0.55, 0.25], max: 100, burn: 1.5, flare: 6.0 },
  tin: { label: 'Estaño', key: 'F4', color: [0.82, 0.86, 0.7], max: 100, burn: 0.33, flare: 1.6 },   // (Alt+F4 agachado cierra la ventana: riesgo aceptado, L25)
  zinc: { label: 'Cinc', key: 'F5', color: [0.85, 0.35, 0.3], max: 100, burn: 1.0, flare: 4.0 },
  brass: { label: 'Latón', key: 'F6', color: [0.55, 0.75, 0.6], max: 100, burn: 1.0, flare: 4.0 },
  copper: { label: 'Cobre', key: 'F7', color: [0.78, 0.47, 0.3], max: 100, burn: 0.25, flare: 1.6 },
  bronze: { label: 'Bronce', key: 'F8', color: [0.85, 0.65, 0.35], max: 100, burn: 0.25, flare: 1.6 },
};
export const METAL_IDS = Object.keys(METALS);

/** Metales que maneja la tecla `code` (KeyboardEvent.code, 'F1'…'F8'); cada tecla es un metal. */
export function metalsForKey(code) {
  return METAL_IDS.filter((m) => METALS[m].key === code);
}

// --- Física de empujar y tirar (Metals de Godot). Fuerzas iguales y opuestas; lo anclado no se mueve. ---
export const BASE_FORCE = 1800;        // newtons a distancia cero, quemando
export const MAX_TARGET_SPEED = 45;
export const MAX_DV_PER_STEP = 8;
export const COPPER_RADIUS = 12;       // radio de la nube de cobre (avivando, el doble)
export const FALLOFF_PLATEAU = 0.35;   // fracción del alcance en la que la fuerza todavía no baja

/** Hasta dónde sirve un metal de masa `mass` (0 = anclado): más masa, más alcance. */
export function effectiveReach(mass, reach) {
  const m = mass > 0 ? mass : 2000;
  const f = Math.min(Math.max(Math.log(m + 1) / 7.6, 0), 1);
  return reach * (0.4 + (0.85 - 0.4) * f);
}

/** Cuánto queda de la fuerza a `dist` m con alcance `reach`: entera en el primer 35 %, después baja hasta 0. */
export function falloff(dist, reach) {
  const t = Math.min(Math.max(1 - Math.max(dist / reach - FALLOFF_PLATEAU, 0) / (1 - FALLOFF_PLATEAU), 0), 1);
  return t ** 1.5;
}

/**
 * Empuja (sign = 1) o tira (sign = -1) del objetivo desde `origin`. Vectores como {x, y, z} (sirven los de three).
 * target = { center, mass (0 = anclado), velocity, impulse(dv) }: si se mueve, se le llama impulse con el cambio
 * de velocidad. Devuelve la aceleración {x, y, z} que recibe quien empuja (de masa userMass).
 * powerMass: hasta qué masa movés vos al objetivo en vez de que él te mueva a vos (sube con el nivel; sin él, userMass).
 */
export function pushPull(origin, userMass, target, strength, sign, dt, reach, baseForce = BASE_FORCE, powerMass = -1) {
  const power = powerMass > 0 ? powerMass : userMass;
  const tx = target.center.x - origin.x, ty = target.center.y - origin.y, tz = target.center.z - origin.z;
  const dist = Math.hypot(tx, ty, tz);
  if (dist < 0.25) return { x: 0, y: 0, z: 0 };
  const dx = tx / dist * sign, dy = ty / dist * sign, dz = tz / dist * sign;   // hacia dónde va el objetivo
  const force = baseForce * strength * falloff(dist, reach);
  let share = 1;
  const mass = target.mass ?? 0;
  if (mass > 0) {
    // si ya sale disparado, deja de "apoyarse" en él
    const v = target.velocity ?? { x: 0, y: 0, z: 0 };
    share = Math.min(Math.max((MAX_TARGET_SPEED - (v.x * dx + v.y * dy + v.z * dz)) / (MAX_TARGET_SPEED * 0.3), 0), 1);
    const dv = Math.min(force / mass * dt, MAX_DV_PER_STEP) * share * Math.min(power / mass, 1) ** 2;   // (lo más pesado que vos casi no se mueve: te movés vos)
    target.impulse?.({ x: dx * dv, y: dy * dv, z: dz * dv });
  }
  // pesos: lo que no se mueve o pesa tanto como vos (o más) te mueve; lo más liviano se mueve él y a vos no
  const reaction = mass <= 0 || mass >= power ? 1 : 0;
  const k = -force * share * reaction / userMass;
  return { x: dx * k, y: dy * k, z: dz * k };
}

/** Color CSS de un metal, más claro (k > 0) o más oscuro (k < 0). */
export function metalCss(m, k = 0, alpha = 1) {
  const c = METALS[m].color.map((v) => Math.round(255 * Math.min(Math.max(k >= 0 ? v + (1 - v) * k : v * (1 + k), 0), 1)));
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
