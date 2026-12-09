// Los lugares de Luthadel según el plano de los libros (L61-L63, docs/mundo/luthadel.md): dónde va cada cosa y cuánto
// ocupa. Las posiciones salen de las X del plano de Nazh (tools/luthadel-trace.mjs: 0,75 m por píxel, origen en la Plaza
// de la Fuente) y, para los torreones que no marca, del atlas interactivo (azurestaticapps, misma imagen). Sin imports: lo usan ground.js (los llanos), city-plan.js (dónde no van casas ni callejones) y cada edificio.
// Origen en la Plaza de la Fuente; el norte es -z. Los que no coinciden con el plano se corrieron para no pisarse (el
// plano marca un punto; acá cada cosa ocupa su terreno): están anotados.
// Cada terreno: { name, x, z, hw, hd } (medio ancho y medio fondo, en m), más lo de cada tipo.

/** La Plaza de la Fuente (L62): el patio elevado con cuatro fuentes y las gradas. */
export const PLAZA = { name: 'Plaza de la Fuente', x: 0, z: 0, hw: 40, hd: 40 };
/** Kredik Shaw (L62): el centro de la colina. Ocupa ~108 × 82 m de medio lado (la roca y sus picos). */
export const HILL = [468, 163], HILL_HALF = [108, 82];
/** Solo web: la explanada de las zonas de prueba (patio, reja, pórtico, casas de muestra, faroles). */
export const TEST_AREA = { x0: -60, x1: 48, z0: 14, z1: 84 };

/** Los torreones de las diez grandes casas (L63), en orden de poder. `plan`: está en el plano o en el atlas; si no, es
 *  propuesto. Venture es la mansión de manor.js (más grande, se recorre); los otros, el kit de landmarks.js. */
export const KEEPS = [
  { name: 'Torreón Venture', house: 'Venture', x: 524, z: -106, hw: 56, hd: 64, plan: true, yaw: 0 },
  { name: 'Torreón Hasting', house: 'Hasting', x: -62, z: 176, hw: 28, hd: 30, plan: true, yaw: Math.PI / 2, tall: true },   // (plano: 4, 176; 66 m al oeste: su llano no toca la pista de balanceo de las pruebas, x = 0)
  { name: 'Torreón Elariel', house: 'Elariel', x: 380, z: 4, hw: 28, hd: 30, plan: true, yaw: Math.PI },
  { name: 'Torreón Tekiel', house: 'Tekiel', x: 345, z: -188, hw: 28, hd: 30, plan: true, yaw: Math.PI / 2 },   // (atlas: 311, -188; fuera del río)
  { name: 'Torreón Lekal', house: 'Lekal', x: 673, z: -61, hw: 28, hd: 30, plan: true, yaw: Math.PI / 2 },
  { name: 'Torreón Erikeller', house: 'Erikeller', x: 229, z: 392, hw: 28, hd: 30, plan: true, yaw: 0 },   // (plano: 229, 374; fuera del río)
  { name: 'Torreón Erikell', house: 'Erikell', x: 797, z: 75, hw: 28, hd: 30, yaw: -Math.PI / 2 },
  { name: 'Torreón Haught', house: 'Haught', x: -517, z: -33, hw: 28, hd: 30, yaw: Math.PI / 2 },
  { name: 'Torreón Urbain', house: 'Urbain', x: 800, z: 433, hw: 28, hd: 30, yaw: Math.PI },
  { name: 'Torreón Buvidas', house: 'Buvidas', x: -158, z: 533, hw: 28, hd: 30, yaw: Math.PI },
];
/** Los cuatro cantones del Ministerio (L63). En el plano, Ortodoxia (NE), Inquisición (SO) y Recursos (S) están pegados al
 *  círculo de Kredik Shaw (unos 90 m); acá la colina ocupa ~216 × 164 m, así que van en la misma dirección, afuera de ella. */
export const CANTONS = [
  { name: 'Cantón de la Ortodoxia', x: 580, z: 52, hw: 25, hd: 22, yaw: -Math.PI / 2 },   // (plano: 496, 134)
  { name: 'Cantón de la Inquisición', x: 380, z: 272, hw: 25, hd: 22, yaw: Math.PI / 2 },   // (plano: 420, 215)
  { name: 'Cantón de los Recursos', x: 488, z: 282, hw: 25, hd: 22, yaw: Math.PI },   // (plano: 483, 255)
  { name: 'Cantón de las Finanzas', x: 79, z: 338, hw: 25, hd: 22, yaw: Math.PI / 2, hall: true },
];
/** La tienda de Clubs (L63, workshop.js): 9 m al oeste de su X del plano (-75, 40), como estaba (el recorrido de referencia). */
export const WORKSHOP = [-84, 42];
/** Otros lugares (L63): terreno y qué es. */
export const GARRISON = { name: 'Guarnición de Luthadel', x: -360, z: -232, hw: 30, hd: 22 };   // (plano: -349, -248, junto a la Puerta del Acero)
export const CAMON = { name: 'Escondite de Camon', x: -314, z: -75, hw: 8, hd: 8 };
export const RITE_HOUSE = { name: 'Casa del Rito', x: 318, z: 525, hw: 12, hd: 10 };   // (propuesta, en The Cracks)
export const DOCKS = { name: 'Muelles', x: 460, z: 590, hw: 14, hd: 50 };   // (plano: los muelles de la orilla oeste)
export const MARKET = [58, 690], MARKET_RADIUS = 22;   // el mercado skaa (plano: el rótulo, contra la muralla)
export const SQUARES = [
  { name: 'Plaza Ahlstrom', x: 615, z: -159, r: 15 },
  { name: 'Cruce Quince', x: 89, z: 391, r: 14 },
  { name: 'Rotonda de la Muralla Vieja', x: 454, z: -53, r: 12 },
];
/** Los puestos de aplacamiento (propuesta): casetas en los barrios skaa, con un aplacador adentro. */
export const SOOTHING = [[-575, -208], [-357, -67], [342, 575], [608, -220]];

/** Todos los terrenos que no son casas de la ciudad (sin la plaza ni la colina, que tienen su forma). */
export const LOTS = [...KEEPS, ...CANTONS, { name: 'Tienda de Clubs', x: WORKSHOP[0], z: WORKSHOP[1], hw: 10, hd: 14 },
  GARRISON, CAMON, RITE_HOUSE, DOCKS, ...SOOTHING.map(([x, z]) => ({ name: 'Puesto de aplacamiento', x, z, hw: 3, hd: 3 }))];
