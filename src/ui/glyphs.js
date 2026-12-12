// Dibujo del HUD en canvas 2D, migrado de Godot (L16): los colores y el aro dorado de hud_kit.gd, los símbolos de los
// metales de metal_glyph.gd y los iconos de las habilidades de skill_icon.gd (el símbolo de su metal y una marca que la
// distingue). Colores: [r, g, b, a?] de 0 a 1, como Color de Godot. Los usan la barra inferior y, después, el árbol (K).
//   const g = pen(ctx);  metalGlyph(g, 'steel', [x, y], r, color);  skillIcon(g, [x, y], half, 'steel_shotgun', color)
const TAU = Math.PI * 2;
export const GOLD = [0.72, 0.62, 0.45], GOLD_LIGHT = [0.95, 0.86, 0.66];

export const css = (c, a = c[3] ?? 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
export const darkened = (c, f) => [c[0] * (1 - f), c[1] * (1 - f), c[2] * (1 - f), c[3] ?? 1];
export const lightened = (c, f) => [c[0] + (1 - c[0]) * f, c[1] + (1 - c[1]) * f, c[2] + (1 - c[2]) * f, c[3] ?? 1];
export const alpha = (c, a) => [c[0], c[1], c[2], a];
const add = (c, x, y) => [c[0] + x, c[1] + y];

/** Lo de CanvasItem que usan los dibujos de Godot, sobre un contexto 2D. */
export function pen(ctx) {
  const stroke = (col, w) => { ctx.strokeStyle = css(col); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); };
  return {
    ctx,
    line(a, b, col, w = 1) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); stroke(col, w); },
    arc(c, r, a0, a1, col, w = 1) { ctx.beginPath(); ctx.arc(c[0], c[1], r, a0, a1); stroke(col, w); },
    circle(c, r, col) { ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, TAU); ctx.fillStyle = css(col); ctx.fill(); },
    poly(pts, col, w = 1) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); stroke(col, w); },
    fill(pts, col) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.fillStyle = css(col); ctx.fill(); },
    rect(x, y, w, h, col) { ctx.fillStyle = css(col); ctx.fillRect(x, y, w, h); },
    frame(x, y, w, h, col, lw = 1) { ctx.strokeStyle = css(col); ctx.lineWidth = lw; ctx.strokeRect(x, y, w, h); },
  };
}

/** Aro con luz arriba a la izquierda y sombra abajo (HudKit.ring). */
export function ring(g, c, r, w, base) {
  g.arc(c, r, 0, TAU, darkened(base, 0.35), w);
  g.arc(c, r, Math.PI * 0.95, Math.PI * 1.85, lightened(base, 0.4), w * 0.55);
  g.arc(c, r, 0, Math.PI * 0.8, darkened(base, 0.55), w * 0.5);
}

function arrow(g, from, to, head, col, w) {
  g.line(from, to, col, w);
  const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy), d = [dx / l, dy / l], s = [-d[1], d[0]];
  g.line(to, [to[0] - d[0] * head + s[0] * head * 0.7, to[1] - d[1] * head + s[1] * head * 0.7], col, w);
  g.line(to, [to[0] - d[0] * head - s[0] * head * 0.7, to[1] - d[1] * head - s[1] * head * 0.7], col, w);
}

// Los símbolos de la tabla alomántica de los libros (L26): máscaras blancas de 128 px recortadas de la tabla, teñidas
// del color pedido al dibujar (una copia por metal y color). Hasta que cargan, y para el atium, el dibujo de Godot.
const SYMBOL_PX = 128, SYMBOLS = {}, tinted = new Map();
// (en Node, para los chequeos, no hay Image: queda el dibujo de Godot)
if (typeof Image !== 'undefined') for (const m of ['steel', 'iron', 'pewter', 'tin', 'zinc', 'brass', 'copper', 'bronze']) {
  SYMBOLS[m] = new Image();
  SYMBOLS[m].src = new URL(`./metal-symbols/${m}.png`, import.meta.url).href;
}
function symbol(metal, col) {
  const img = SYMBOLS[metal];
  if (!img?.complete || !img.naturalWidth) return null;
  const key = `${metal}|${css(col)}`;
  let c = tinted.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = SYMBOL_PX;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, SYMBOL_PX, SYMBOL_PX);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = css(col); x.fillRect(0, 0, SYMBOL_PX, SYMBOL_PX);
    tinted.set(key, c);
  }
  return c;
}

/** El símbolo de `metal` centrado en `c` dentro de un círculo de radio `r` (MetalGlyph.draw). */
export function metalGlyph(g, metal, c, r, col, w = 2) {
  const img = symbol(metal, col);
  if (img) { g.ctx.drawImage(img, c[0] - r * 0.9, c[1] - r * 0.9, r * 1.8, r * 1.8); return; }
  const P = (x, y) => add(c, x * r, y * r);
  switch (metal) {
    case 'gold':
      g.arc(c, r * 0.38, 0, TAU, col, w);
      for (let k = 0; k < 8; k++) { const a = TAU * k / 8; g.line(P(Math.cos(a) * 0.55, Math.sin(a) * 0.55), P(Math.cos(a) * 0.8, Math.sin(a) * 0.8), col, w * 0.8); }
      break;
    case 'steel':
      arrow(g, P(0, 0.55), P(0, -0.6), r * 0.32, col, w);
      g.line(P(-0.4, 0.55), P(0.4, 0.55), col, w);
      for (const s of [-1, 1]) g.line(P(s * 0.45, 0.1), P(s * 0.62, -0.2), col, w * 0.7);
      break;
    case 'iron':
      arrow(g, P(0, -0.65), P(0, 0.35), r * 0.32, col, w);
      g.arc(P(0, 0.25), r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI, col, w);
      break;
    case 'pewter':
      g.poly([P(-0.55, -0.55), P(0.55, -0.55), P(0.5, 0.1), P(0, 0.65), P(-0.5, 0.1), P(-0.55, -0.55)], col, w);
      g.line(P(0, -0.4), P(0, 0.4), col, w);
      g.line(P(-0.3, -0.1), P(0.3, -0.1), col, w);
      break;
    case 'atium':
      g.arc(c, r * 0.72, 0, TAU, col, w * 0.7);
      g.poly([P(-0.38, -0.5), P(0.38, -0.5), c, P(0.38, 0.5), P(-0.38, 0.5), c, P(-0.38, -0.5)], col, w);
      g.fill([P(-0.22, 0.5), P(0.22, 0.5), P(0, 0.22)], col);
      break;
    case 'zinc': {
      const flame = [];
      for (let i = 0; i < 25; i++) {
        const t = i / 24 * TAU, rad = 0.42 + 0.18 * Math.sin(t * 0.5);
        flame.push(P(Math.sin(t) * rad * 0.8, -Math.cos(t) * rad - 0.25 * Math.max(Math.cos(t), 0) ** 3 + 0.12));
      }
      g.poly(flame, col, w);
      g.arc(P(0, 0.3), r * 0.18, Math.PI, TAU, col, w * 0.8);
      break;
    }
    case 'copper':
      g.arc(P(-0.3, 0.05), r * 0.28, Math.PI * 0.5, Math.PI * 1.6, col, w);
      g.arc(P(0, -0.12), r * 0.36, Math.PI * 1.05, Math.PI * 1.95, col, w);
      g.arc(P(0.33, 0.05), r * 0.28, Math.PI * 1.4, Math.PI * 2.5, col, w);
      g.line(P(-0.3, 0.33), P(0.33, 0.33), col, w);
      g.line(P(-0.45, 0.55), P(0.45, 0.55), col, w * 0.6);
      break;
    case 'bronze':
      g.circle(c, r * 0.12, col);
      for (let k = 0; k < 3; k++) for (const s of [0, Math.PI]) g.arc(c, r * (0.3 + 0.18 * k), s - 0.6, s + 0.6, alpha(col, (col[3] ?? 1) * (1 - 0.25 * k)), w);
      break;
    case 'tin':
      g.arc(P(0, 0.45), r * 0.75, -Math.PI * 0.78, -Math.PI * 0.22, col, w);
      g.arc(P(0, -0.45), r * 0.75, Math.PI * 0.22, Math.PI * 0.78, col, w);
      g.arc(c, r * 0.2, 0, TAU, col, w);
      g.circle(c, r * 0.08, col);
      break;
    case 'brass':
      for (let k = 0; k < 3; k++) {
        const y = (k - 1) * 0.32, line = [];
        for (let i = 0; i < 13; i++) { const x = -0.6 + 1.2 * i / 12; line.push(P(x, y + Math.sin(x * 5) * 0.08 * (1 - 0.3 * k))); }
        g.poly(line, col, w);
      }
      break;
    default:
      g.circle(c, r * 0.3, col);
  }
}

const COIN = [0.82, 0.58, 0.32], RED = [0.9, 0.35, 0.3], BONE = [0.95, 0.9, 0.8], ORANGE = [0.95, 0.55, 0.3], TIN = [0.82, 0.86, 0.7];
const ZINC = [0.97, 0.5, 0.4], BRASS = [0.78, 0.9, 0.78], COPPER = [0.98, 0.68, 0.45], BRONZE = [0.92, 0.78, 0.52];   // (Gabi, 2026-12-12)

/** El icono de una habilidad (SkillIcon.draw): el símbolo de su metal y su marca. */
export function skillIcon(g, c, half, skill, metal, col) {
  const light = lightened(col, 0.3), P = (x, y) => add(c, x * half, y * half);
  metalGlyph(g, metal, c, half * 0.6, light, 2.2);
  switch (skill) {
    case 'steel_combat_coin':
      g.circle(P(0.45, 0.45), half * 0.2, COIN);
      g.arc(P(0.45, 0.45), half * 0.2, 0, TAU, [0.4, 0.26, 0.14], 1.2);
      break;
    case 'steel_shotgun':   // (LG3: era steel_coin_burst)
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 0.55; g.circle(P(Math.cos(a) * 0.78, Math.sin(a) * 0.78), half * 0.1, COIN); }
      break;
    case 'steel_coin_shield':
      g.arc(c, half * 0.82, 0, TAU, alpha(COIN, 0.9), 1.6);
      for (let k = 0; k < 5; k++) { const a = TAU * k / 5; g.circle(P(Math.cos(a) * 0.82, Math.sin(a) * 0.82), half * 0.09, [0.95, 0.75, 0.45]); }
      break;
    case 'steel_magnetic_field':
      for (let k = 0; k < 6; k++) { const a = TAU * k / 6; g.arc(c, half * 0.85, a, a + 0.55, light, 1.6); }
      break;
    case 'iron_swing':   // (era iron_drag)
      for (const s of [-1, 1]) { g.line(P(s * 0.85, 0.55), P(s * 0.4, 0.55), RED, 2); g.line(P(s * 0.4, 0.55), P(s * 0.55, 0.42), RED, 2); }
      break;
    case 'iron_claw':   // (era iron_hook)
      g.arc(P(0.45, 0.4), half * 0.28, -Math.PI * 0.2, Math.PI * 1.3, RED, 2.4); break;
    case 'iron_snatch':   // (era iron_disarm)
      g.line(P(-0.85, 0.8), P(-0.3, 0.5), BONE, 2.4); g.line(P(-0.55, 0.38), P(-0.55, 0.8), BONE, 1.6); break;
    case 'pewter_charge':
      for (let k = 0; k < 3; k++) { const x = -0.2 + k * 0.38; g.line(P(x, -0.35), P(x + 0.22, 0), ORANGE, 2); g.line(P(x + 0.22, 0), P(x, 0.35), ORANGE, 2); }
      break;
    case 'pewter_frenzy':   // (era pewter_fury)
      for (let k = 0; k < 8; k++) { const a = TAU * k / 8; g.line(P(Math.cos(a) * 0.7, Math.sin(a) * 0.7), P(Math.cos(a) * 0.95, Math.sin(a) * 0.95), [0.95, 0.5, 0.2], 2); }
      break;
    case 'iron_well':   // (era iron_mass_yank)
      g.arc(c, half * 0.85, 0, TAU, alpha(RED, 0.9), 1.6);
      for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + Math.PI / 4; g.circle(P(Math.cos(a) * 0.85, Math.sin(a) * 0.85), half * 0.1, RED); }
      break;
    case 'tin_senses': g.arc(c, half * 0.9, 0, TAU, alpha(TIN, 0.8), 1.4); break;
    case 'tin_read':   // (era tin_focus)
      g.arc(c, half * 0.85, 0, TAU, TIN, 1.6);
      for (let k = 0; k < 4; k++) { const a = TAU * k / 4; g.line(P(Math.cos(a) * 0.62, Math.sin(a) * 0.62), P(Math.cos(a), Math.sin(a)), TIN, 1.6); }
      break;
    case 'tin_trail':   // (era tin_ear)
      for (let k = 0; k < 2; k++) g.arc(P(0.2, 0), half * (0.75 + 0.25 * k), -0.9, 0.9, alpha(TIN, 0.8), 1.5); break;
    case 'tin_mark':
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const k = P(sx * 0.9, sy * 0.9);
        g.line(k, add(k, -sx * half * 0.35, 0), [0.95, 0.9, 0.7], 1.8);
        g.line(k, add(k, 0, -sy * half * 0.35), [0.95, 0.9, 0.7], 1.8);
      }
      break;
    case 'tin_extreme':
      for (let k = 0; k < 3; k++) for (const s of [0, Math.PI]) g.arc(c, half * (0.55 + 0.22 * k), s - 0.7, s + 0.7, alpha(TIN, 0.9 - 0.2 * k), 1.5);
      break;
    // --- (Gabi, 2026-12-12) las que no tenían marca, con el mismo criterio: el símbolo del metal y una marca alrededor ---
    case 'steel_light_push':   // una flecha que sale
      g.line(P(0.5, 0), P(0.97, 0), light, 2); g.poly([P(0.78, -0.17), P(0.97, 0), P(0.78, 0.17)], light, 2);
      break;
    case 'steel_coin_rain':   // monedas que caen
      for (let k = -1; k <= 1; k++) { const x = k * 0.42, y = -0.72 + Math.abs(k) * 0.12; g.line(P(x, y - 0.3), P(x, y - 0.14), alpha(COIN, 0.6), 1.2); g.circle(P(x, y), half * 0.1, COIN); }
      break;
    case 'iron_pull':   // una flecha que entra
      g.line(P(0.97, 0), P(0.55, 0), RED, 2); g.poly([P(0.72, -0.17), P(0.55, 0), P(0.72, 0.17)], RED, 2);
      break;
    case 'iron_coin_magnet':   // la herradura y una moneda
      g.arc(P(0.58, 0.62), half * 0.22, 0, Math.PI, RED, 2.4);
      for (const s of [-1, 1]) g.line(P(0.58 + s * 0.22, 0.62), P(0.58 + s * 0.22, 0.42), RED, 2.4);
      g.circle(P(0.58, 0.12), half * 0.09, COIN);
      break;
    case 'pewter_dash':   // rayas de velocidad
      for (const y of [-0.25, 0, 0.25]) g.line(P(-0.98, y), P(-0.66 + Math.abs(y) * 0.4, y), ORANGE, 2);
      break;
    case 'pewter_postpone':   // un reloj de arena
      g.poly([P(0.42, 0.42), P(0.82, 0.42), P(0.42, 0.95), P(0.82, 0.95), P(0.42, 0.42)], ORANGE, 1.6);
      break;
    case 'pewter_riposte':   // dos hojas cruzadas
      g.line(P(0.42, -0.95), P(0.95, -0.42), ORANGE, 2); g.line(P(0.95, -0.95), P(0.42, -0.42), ORANGE, 2);
      break;
    case 'zinc_provoke':   // tres gritos
      for (let k = -1; k <= 1; k++) { const x = k * 0.32; g.line(P(x, -0.98), P(x * 1.1, -0.76), ZINC, 2); g.circle(P(x * 1.15, -0.66), half * 0.05, ZINC); }
      break;
    case 'zinc_rally':   // la corona
      g.poly([P(-0.42, -0.68), P(-0.42, -0.97), P(-0.21, -0.8), P(0, -1), P(0.21, -0.8), P(0.42, -0.97), P(0.42, -0.68), P(-0.42, -0.68)], ZINC, 1.7);
      break;
    case 'zinc_discord':   // los hilos de títere
      g.line(P(-0.55, -0.97), P(0.55, -0.97), ZINC, 2);
      for (const x of [-0.42, 0, 0.42]) g.line(P(x, -0.97), P(x, -0.66 - (x ? 0 : 0.06)), alpha(ZINC, 0.8), 1.2);
      break;
    case 'zinc_contagion':   // de uno a los de al lado
      g.line(P(0.55, 0), P(0.86, -0.4), alpha(ZINC, 0.7), 1.2); g.line(P(0.55, 0), P(0.92, 0.05), alpha(ZINC, 0.7), 1.2); g.line(P(0.55, 0), P(0.82, 0.45), alpha(ZINC, 0.7), 1.2);
      for (const [x, y] of [[0.86, -0.4], [0.92, 0.05], [0.82, 0.45]]) g.circle(P(x, y), half * 0.08, ZINC);
      break;
    case 'zinc_burst':   // estalla
      for (let k = 0; k < 12; k++) { const a = TAU * k / 12 + 0.26, r0 = k % 2 ? 0.8 : 0.68; g.line(P(Math.cos(a) * r0, Math.sin(a) * r0), P(Math.cos(a) * 0.98, Math.sin(a) * 0.98), ZINC, k % 2 ? 1.4 : 2); }
      break;
    case 'brass_calm':   // una ola quieta
      g.poly(Array.from({ length: 13 }, (_, i) => P(-0.7 + i * 0.117, 0.84 + 0.07 * Math.sin(i * 1.05))), BRASS, 1.7);
      break;
    case 'brass_dishearten':   // para abajo
      g.line(P(0.78, -0.35), P(0.78, 0.4), BRASS, 2); g.poly([P(0.62, 0.24), P(0.78, 0.42), P(0.94, 0.24)], BRASS, 2);
      break;
    case 'brass_field':   // un área
      for (let k = 0; k < 10; k++) { const a = TAU * k / 10; g.arc(c, half * 0.88, a, a + 0.36, BRASS, 1.6); }
      break;
    case 'brass_relief':   // alivio: una cruz
      g.line(P(0.72, -0.95), P(0.72, -0.5), BRASS, 2.4); g.line(P(0.5, -0.72), P(0.94, -0.72), BRASS, 2.4);
      break;
    case 'brass_yield':   // la bandera
      g.line(P(-0.8, 0.97), P(-0.8, 0.38), BONE, 1.6); g.fill([P(-0.8, 0.38), P(-0.42, 0.5), P(-0.8, 0.64)], BONE);
      break;
    case 'copper_cloud':   // una nube
      for (const [x, r] of [[-0.3, 0.17], [0, 0.22], [0.3, 0.17]]) g.arc(P(x, 0.8), half * r, Math.PI, TAU, COPPER, 1.6);
      g.line(P(-0.47, 0.8), P(0.47, 0.8), COPPER, 1.6);
      break;
    case 'copper_decoy':   // otro, de mentira
      for (let k = 0; k < 6; k++) { const a = TAU * k / 6; g.arc(P(0.66, -0.62), half * 0.24, a, a + 0.6, COPPER, 1.5); }
      break;
    case 'copper_mirror':   // reflejo
      g.line(P(0.74, -0.62), P(0.74, 0.62), COPPER, 1.6);
      g.poly([P(0.62, -0.2), P(0.5, 0), P(0.62, 0.2)], COPPER, 1.6); g.poly([P(0.86, -0.2), P(0.98, 0), P(0.86, 0.2)], COPPER, 1.6);
      break;
    case 'copper_step':   // pasos
      for (const [x, y] of [[-0.32, 0.86], [0.12, 0.72]]) { g.circle(P(x, y), half * 0.08, COPPER); g.circle(P(x - 0.02, y + 0.15), half * 0.05, COPPER); }
      break;
    case 'copper_vanish':   // se va apagando
      for (let k = 0; k < 10; k++) { const a = TAU * k / 10 - Math.PI / 2; g.circle(P(Math.cos(a) * 0.88, Math.sin(a) * 0.88), half * 0.06, alpha(COPPER, 1 - k * 0.09)); }
      break;
    case 'bronze_heartbeat':   // un latido
      g.poly([P(-0.8, 0.8), P(-0.28, 0.8), P(-0.14, 0.6), P(0, 0.98), P(0.14, 0.68), P(0.28, 0.8), P(0.8, 0.8)], BRONZE, 1.6);
      break;
    case 'bronze_probe':   // tantea
      g.line(P(0.42, -0.42), P(0.8, -0.8), alpha(BRONZE, 0.8), 1.4); g.arc(P(0.84, -0.84), half * 0.12, 0, TAU, BRONZE, 1.6);
      break;
    case 'bronze_pulse':   // el pulso que se abre
      g.arc(c, half * 0.78, 0, TAU, BRONZE, 1.6); g.arc(c, half * 0.96, 0, TAU, alpha(BRONZE, 0.45), 1.2);
      break;
    case 'bronze_reserves':   // cuánto le queda
      [0.5, 0.32, 0.18].forEach((h, k) => g.line(P(0.48 + k * 0.2, 0.95), P(0.48 + k * 0.2, 0.95 - h), BRONZE, 2.6));
      break;
    case 'bronze_warning':   // aviso
      g.poly([P(0, -1), P(-0.24, -0.6), P(0.24, -0.6), P(0, -1)], BRONZE, 1.6); g.circle(P(0, -0.69), half * 0.04, BRONZE);
      break;
  }
}
