// Esquina derecha del HUD (L21), migrada de Godot tal como estaba: a la derecha de la barra inferior, las seis casillas
// de consumibles (hud_corner.gd: un frasco lleno por casilla, la T en el primero) con la franja del oro (las monedas del
// monedero) debajo; y en la esquina inferior derecha, el círculo del arma (weapon_dial.gd). Todavía no hay armas en la
// web: el círculo dice "Sin arma". Se achican con la ventana igual que la barra (HudKit.ui_scale).
//   const corner = createHudCorner({ vials, coins });   cada cuadro: corner.update(segundos reales)
import { pen, ring, css, darkened, lightened, alpha, GOLD, GOLD_LIGHT } from './glyphs.js';
import { W as BAR_W } from './ability-bar.js';

const GAP = 10, BOTTOM = 8, RIGHT = [176, 164], ITEM = 46, ITEM_GAP = 5, GOLD_RECT = [14, 132, 148, 24];
const DIAL = [180, 192], RADIUS = 69, MARGIN = 14;
const FULL = [1650, 880];
const PANEL_TOP = [0.085, 0.09, 0.11, 0.94], PANEL_BOTTOM = [0.03, 0.033, 0.045, 0.94];
export const VIAL_COLORS = [[0.9, 0.22, 0.22], [0.95, 0.78, 0.25], [0.3, 0.6, 1.0]];
/** Un entero con punto de miles (1.250). */
export const thousands = (n) => String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function layer(css0) {
  const c = document.createElement('canvas');
  c.style.cssText = `position:fixed;pointer-events:none;z-index:5;${css0}`;
  document.body.appendChild(c);
  return { c, ctx: c.getContext('2d') };
}
function fit(l, w, h, s) {
  const dpr = devicePixelRatio || 1, cw = Math.round(w * s * dpr), ch = Math.round(h * s * dpr);
  if (l.c.width !== cw || l.c.height !== ch) { l.c.width = cw; l.c.height = ch; l.c.style.width = `${w * s}px`; l.c.style.height = `${h * s}px`; }
  l.ctx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  l.ctx.clearRect(0, 0, w, h);
}

export function createHudCorner({ vials, coins }) {
  const items = layer(`bottom:${BOTTOM}px;left:50%`), dial = layer(`right:${MARGIN}px;bottom:${MARGIN}px`);

  /** Panel de esquinas cortadas con degradado y doble borde dorado (HudKit.panel). */
  function panel(ctx, g, x, y, w, h, cut) {
    const pts = [[x + cut, y], [x + w - cut, y], [x + w, y + cut], [x + w, y + h - cut], [x + w - cut, y + h], [x + cut, y + h], [x, y + h - cut], [x, y + cut]];
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, css(PANEL_TOP)); grad.addColorStop(1, css(PANEL_BOTTOM));
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    g.poly([...pts, pts[0]], alpha(GOLD, 0.95), 2);
    g.frame(x + 5, y + 5, w - 10, h - 10, alpha(GOLD, 0.16), 1);
    for (const [cx, cy] of [[x + cut * 0.55, y + cut * 0.55], [x + w - cut * 0.55, y + cut * 0.55], [x + w - cut * 0.55, y + h - cut * 0.55], [x + cut * 0.55, y + h - cut * 0.55]]) diamond(g, [cx, cy], 3, alpha(GOLD_LIGHT, 0.9));
  }
  const diamond = (g, c, s, col) => g.fill([[c[0], c[1] - s], [c[0] + s * 0.7, c[1]], [c[0], c[1] + s], [c[0] - s * 0.7, c[1]]], col);
  /** Disco con degradado radial (HudKit.disc). */
  function disc(g, c, r, inner, outer, steps = 8) {
    for (let i = 0; i < steps; i++) { const t = i / (steps - 1); g.circle(c, r * (1 - t * 0.9), outer.map((v, k) => v + ((inner[k] ?? 1) - v) * t)); }
  }
  function ellipse(g, c, rx, ry, col) { g.fill(Array.from({ length: 24 }, (_, i) => [c[0] + Math.cos(i / 24 * Math.PI * 2) * rx, c[1] + Math.sin(i / 24 * Math.PI * 2) * ry]), col); }
  /** Un frasco lleno (HudKit.vial), centrado en c y escalado s. */
  function vial(ctx, g, c, s, col) {
    ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(s, s);
    const glass = [0.75, 0.85, 0.95, 0.75];
    for (let k = 0; k < 4; k++) g.circle([0, 6], 14 + k * 3, alpha(col, 0.08 * (4 - k)));
    disc(g, [0, 8], 13, [...lightened(col, 0.35).slice(0, 3), 1], [...darkened(col, 0.35).slice(0, 3), 1]);
    g.rect(-4.5, -13, 9, 12, darkened(col, 0.2));
    g.arc([0, 8], 13, 0, Math.PI * 2, glass, 1.8);
    g.frame(-4.5, -13, 9, 12, glass, 1.5);
    g.rect(-6, -17, 12, 4, [0.55, 0.38, 0.2, 0.95]);
    g.arc([0, 8], 9, Math.PI * 1.05, Math.PI * 1.45, [1, 1, 1, 0.5], 2);
    ctx.restore();
  }
  /** La pila de monedas del oro (HudKit.coin_stack). */
  function coinStack(ctx, g, c, s, has) {
    ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(s, s);
    const coin = has ? [0.88, 0.88, 0.9] : [0.36, 0.36, 0.38];
    for (let k = 0; k < 4; k++) {
      const y = 12 - k * 7.5;
      ellipse(g, [0, y + 4], 16, 6, darkened(coin, 0.55));
      g.rect(-16, y - 1, 32, 5, darkened(coin, 0.35));
      for (let j = 0; j < 7; j++) g.line([-14 + j * 4.7, y], [-14 + j * 4.7, y + 4], darkened(coin, 0.6), 1);
      ellipse(g, [0, y], 16, 6, coin);
      ellipse(g, [0, y], 11, 4, lightened(coin, 0.2));
    }
    ctx.restore();
  }
  function text(ctx, s, x, y, px, col, align = 'left') {
    ctx.font = `600 ${px}px system-ui,sans-serif`; ctx.textAlign = align; ctx.fillStyle = css(col); ctx.fillText(s, x, y);
  }

  function drawItems(s) {
    const { ctx } = items, g = pen(ctx);
    fit(items, RIGHT[0], RIGHT[1], s);
    items.c.style.transform = `translateX(${BAR_W * 0.5 * s + GAP}px)`;   // pegado a la derecha de la barra
    panel(ctx, g, 0, 0, RIGHT[0], RIGHT[1], 9);
    const max = Math.max(vials?.max ?? 0, 0), left = vials?.charges ?? 0;
    for (let i = 0; i < 6; i++) {
      const x = 14 + (i % 3) * (ITEM + ITEM_GAP), y = 16 + Math.floor(i / 3) * (ITEM + ITEM_GAP);
      g.rect(x, y, ITEM, ITEM, [0.03, 0.035, 0.05, 0.95]);
      g.frame(x, y, ITEM, ITEM, alpha(GOLD, 0.45), 1.2);
      // solo se dibujan los frascos que quedan: la casilla de uno gastado queda vacía
      if (i < max && i < left) {
        vial(ctx, g, [x + ITEM / 2, y + ITEM / 2 - 1], 0.8, VIAL_COLORS[i % VIAL_COLORS.length]);
        if (i === 0) { g.rect(x + ITEM - 17, y + ITEM - 14, 14, 12, [0.02, 0.022, 0.03, 0.9]); text(ctx, 'T', x + ITEM - 10, y + ITEM - 5, 10, [1, 1, 1, 0.8], 'center'); }
      }
    }
    // oro: una franja propia debajo de las casillas, en naranja cuando se acaba
    const count = coins?.held ?? 0, [gx, gy, gw, gh] = GOLD_RECT;
    g.rect(gx, gy, gw, gh, [0.03, 0.035, 0.05, 0.95]);
    g.frame(gx, gy, gw, gh, alpha(GOLD, 0.45), 1.2);
    coinStack(ctx, g, [gx + 17, gy + 12], 0.34, count > 0);
    text(ctx, thousands(count), gx + gw - 8, gy + 17.5, 17, count > 0 ? [0.98, 0.84, 0.4] : [1, 0.7, 0.4], 'right');
  }

  function drawDial(s) {
    const { ctx } = dial, g = pen(ctx), c = [DIAL[0] / 2, RADIUS + 9];
    fit(dial, DIAL[0], DIAL[1], s);
    disc(g, c, RADIUS, [0.1, 0.1, 0.12], [0.02, 0.022, 0.03]);
    ring(g, c, RADIUS, 6, GOLD);
    g.arc(c, RADIUS - 10, 0, Math.PI * 2, [1, 1, 1, 0.1], 1.5);
    for (let k = 0; k < 4; k++) { const a = Math.PI * 2 * k / 4 - Math.PI / 2; diamond(g, [c[0] + Math.cos(a) * RADIUS, c[1] + Math.sin(a) * RADIUS], 6, alpha(GOLD_LIGHT, 0.95)); }
    // shortcut: sin armas migradas no hay icono ni cambio de arma (rueda); cuando lleguen, weapon_icon y el destello
    text(ctx, 'Sin arma', DIAL[0] / 2, DIAL[1] - 8, 19, [1, 1, 1, 0.55 + 0.4 * 0.7], 'center');
  }

  let drawn = '', dialDrawn = '';
  return {
    update() {
      const s = Math.min(Math.max(Math.min(innerWidth / FULL[0], innerHeight / FULL[1]), 0.5), 1), dpr = devicePixelRatio;
      // (F33: only when something it shows changes; the same picture otherwise)
      const key = `${s} ${dpr} ${vials?.max} ${vials?.charges} ${coins?.held}`;
      if (key !== drawn) { drawn = key; drawItems(s); }
      if (`${s} ${dpr}` !== dialDrawn) { dialDrawn = `${s} ${dpr}`; drawDial(s); }
    },
  };
}
