// El salón de baile de las grandes casas (L65, de docs/mundo/interiores.md): una nave larga y alta con el piso de baldosas que
// dibuja curvas de bruma, vitrales a los dos lados, pilares con un animal de piedra arriba, galería baja bajo las ventanas con
// mesas, estandartes colgando del techo, la mesa del señor en un balcón bajo al fondo, un balcón corrido con faroles azules
// sobre la pared del fondo y la escalera que sube a él. Sirve para la mansión Venture (manor.js) y para el torreón de cada casa
// (landmarks.js): quien lo usa le pasa `box(u0, v0, u1, v1, y0, y1, color, glow)` (cajas alineadas a los ejes del salón) y las
// medidas del hueco. Eje u: el largo (el fondo está en u0); v: el ancho. `swap` los cambia por (z, x) si el largo va por z.
//   furnishHall({ box, ramp, u0, u1, v0, v1, f, h, color })   (`ramp(uBot, yBot, uTop, yTop, vA, vB, color)`: la escalera, como rampa)  → { balconyY, stair, table, pillars }
const SWIRL = ['#8b8d93', '#d9dbe0'];

export function furnishHall({ box, ramp, u0, u1, v0, v1, f, h, color = '#7a2d2d', swap = false }) {
  const B = (a0, b0, a1, b1, y0, y1, col, glow = false) => (swap ? box(b0, a0, b1, a1, y0, y1, col, glow) : box(a0, b0, a1, b1, y0, y1, col, glow));
  const mid = (v0 + v1) / 2, len = u1 - u0, wid = v1 - v0, stone = '#5d5954', dark = '#2a2724', wood = '#4a3524';
  const info = { pillars: 0, tables: 0, banners: 0, lamps: 0 };

  // el piso: dos hebras de baldosas que serpentean, grises y blancas, como bruma
  for (let k = 0; k < 2; k++) {
    for (let u = u0 + 1; u < u1 - 1; u += 1.6) {
      const v = mid + Math.sin(u * 0.32 + k * 2.1) * wid * 0.28 * (k ? -1 : 1);
      B(u, v - 0.9, u + 1.7, v + 0.9, f, f + 0.04, SWIRL[k]);
    }
  }
  B(u0 + 1, mid - 0.4, u1 - 1, mid + 0.4, f, f + 0.035, SWIRL[1]);

  // el balcón corrido sobre la pared del fondo, con baranda y faroles azules, y la escalera a su izquierda (la de v0)
  const by = f + Math.min(h * 0.5, 9.5), bd = 4;
  B(u0, v0, u0 + bd, v1, by - 0.3, by, stone);
  B(u0 + bd - 0.15, v0 + 2.8, u0 + bd, v1, by, by + 1.1, dark);
  for (let v = v0 + 4; v < v1 - 1; v += 3.2) { B(u0 + bd - 0.4, v - 0.12, u0 + bd - 0.2, v + 0.12, by + 1.1, by + 1.6, '#4aa8ff', true); info.lamps++; }
  const run = Math.min(len * 0.4, 18), su = u0 + bd + run;
  ramp(su, f, u0 + bd, by, v0, v0 + 2.7, '#6a655e');   // (rampa y no escalones: el controlador sube rampas, como la escalera de Kredik Shaw)
  const stair = { u0: u0 + bd, u1: su, v0, v1: v0 + 2.7, top: by };

  // la mesa del señor, en un balcón bajo metido en la pared del fondo
  B(u0 + bd, mid - 5, u0 + bd + 4.6, mid + 5, f, f + 1.3, stone);
  B(u0 + bd + 1.2, mid - 3.2, u0 + bd + 2.6, mid + 3.2, f + 1.3, f + 2.1, wood);
  for (let v = mid - 2.8; v < mid + 3; v += 1.4) B(u0 + bd + 2.9, v - 0.3, u0 + bd + 3.5, v + 0.3, f + 1.3, f + 1.85, '#2a1c10');
  B(u0 + bd + 1.0, mid - 1.0, u0 + bd + 1.5, mid + 1.0, f + 1.3, f + 3.4, '#7a2d2d');   // (el sillón alto del señor)

  // pilares con su animal de piedra, galería baja bajo las ventanas con mesas, y los vitrales entre pilar y pilar
  const gStart = su + 3, step = 7.5, vit = ['#6a3aa0', color, '#c8962a', color];
  let vi = 0;
  for (let u = gStart; u < u1 - 2; u += step) {
    for (const side of [0, 1]) {
      const a = side ? v1 - 1.5 : v0, b = side ? v1 : v0 + 1.5;
      if (!side && u < su + 2) continue;
      B(u - 0.6, a, u + 0.6, b, f, f + h * 0.62, stone);   // el pilar
      B(u - 0.8, a, u + 0.8, b, f + h * 0.62, f + h * 0.62 + 0.4, stone);   // el capitel
      const y = f + h * 0.62 + 0.4;
      B(u - 0.7, a + 0.2, u + 0.7, a + 1.1, y, y + 0.8, '#6a655e');   // el cuerpo del animal
      B(u + 0.5, a + 0.1, u + 1.0, a + 0.7, y + 0.5, y + 1.2, '#6a655e');                                  // la cabeza
      B(u - 0.6, a + (side ? 0.5 : 0.3), u - 0.2, a + (side ? 0.9 : 0.8), y + 0.8, y + 1.5, '#5d5954');   // el lomo
      info.pillars++;
      const ua = u + 0.9, ub = u + step - 0.9;   // el vitral de al lado
      if (ub < u1 - 1) B(ua, side ? v1 - 0.12 : v0 + 0.02, ub, side ? v1 - 0.02 : v0 + 0.12, f + h * 0.25, f + h * 0.85, vit[vi++ % 4], true);
    }
  }
  // (la galería: un cielorraso bajo de 3 m de fondo a cada lado, desde la escalera hasta el frente, con una mesa cada 6 m)
  for (const side of [0, 1]) {
    const a = side ? v1 - 3 : v0, b = side ? v1 : v0 + 3, from = side ? u0 + bd + 4 : su + 2;
    B(from, a, u1 - 1, b, f + 4.2, f + 4.6, '#4a4743');
    for (let u = from + 4; u < u1 - 3; u += 6) { B(u - 0.9, (a + b) / 2 - 0.4, u + 0.9, (a + b) / 2 + 0.4, f, f + 0.9, wood); info.tables++; }
  }
  // estandartes del techo (de ancho de color de la casa) y vigas con las claves talladas
  for (let u = u0 + 8; u < u1 - 4; u += 9) {
    for (const v of [mid - wid * 0.22, mid + wid * 0.22]) { B(u - 0.5, v - 0.05, u + 0.5, v + 0.05, f + h - 7, f + h - 0.4, color); info.banners++; }
    B(u - 0.25, v0 + 0.3, u + 0.25, v1 - 0.3, f + h - 0.9, f + h - 0.4, stone);
  }
  return { ...info, balconyY: by, stair, table: { u: u0 + bd + 2, v: mid }, floor: f };
}
