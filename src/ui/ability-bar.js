// La barra inferior (L16), migrada de Godot tal como estaba (ability_hud.gd): el retrato con la experiencia como un arco
// dorado alrededor y el nivel en un círculo (y los puntos sin gastar, que abren el árbol con K); las habilidades en dos
// filas con su icono, su tecla y su recarga (arriba 1 a 5; debajo R F Z X C, las teclas de F7); a la derecha, más chicas,
// el Empuje básico (Q), el Tirón básico (E) y la moneda de combate (clic derecho); y abajo la vida (verde, con la estela
// de lo recién perdido) y la resistencia (azul; naranja sin aliento). Se achica con la ventana (HudKit.ui_scale).
// Encima, los efectos que te afectan (L22), como los del LoL: ver drawEffects.
// El retrato es Vin pintada (G8, ui/portrait.js); sin ella (o mientras carga), una silueta dibujada.
//   const bar = createAbilityBar({ progress, slots, vitals, effects, portrait });   cada cuadro: bar.update(segundos reales)
import { find } from '../progression/skill-tree.js';
import { keyName, xpForNext, MAX_LEVEL } from '../progression/progression.js';
import { METALS } from '../allomancy/metals.js';
import { pen, ring, skillIcon, metalGlyph, css, darkened, lightened, alpha, GOLD, GOLD_LIGHT } from './glyphs.js';

export const W = 622;
const H = 164, TOP = 32;   // TOP: lugar arriba para los efectos (L22)
const PORTRAIT_C = [86, 82], PORTRAIT_R = 69, XP_START = -1.4, XP_SPAN = 1.885;
const BOX = 44, BOX_GAP = 10, ROW_X = 178, ROW_Y = 10, BASIC = 38, LOW_Y = 66;
/** Ranuras de la fila de arriba (1 2 3 4 5) y de la de abajo (R F Z X C); a la derecha, Q y E. */
export const MAIN_SLOTS = [0, 1, 2, 3, 4], LOW_SLOTS = [5, 6, 7, 8, 9], BASIC_SLOTS = [10, 11];
const BAR_X = 178, BAR_W = 436;
const GREEN = [0.2, 0.72, 0.28], BLUE = [0.2, 0.46, 0.9], TIRED = [0.95, 0.55, 0.2];
const FULL = [1650, 880];
const EFFECT = 25;   // lado de los íconos de los efectos sobre la barra   // ventana en la que la barra se ve a tamaño natural
const COIN = 'steel_combat_coin';
const colorOf = (metal) => METALS[metal]?.color ?? [0.8, 0.8, 0.85];

export function createAbilityBar({ progress, slots, vitals, effects = null, portrait: live = null }) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);pointer-events:none;z-index:5';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d'), g = pen(ctx);
  let trail = vitals.health, trailHold = 0, last = vitals.health, time = 0;

  function box(x, y, size, skill, key) {
    const learned = !!skill && progress.skillLevel(skill) >= 1, active = learned && slots.active(skill);
    g.rect(x, y, size, size, [0.04, 0.045, 0.06, 0.96]);
    const info = skill && find(skill);
    if (info) {
      const col = colorOf(info.metal);
      g.rect(x + 3, y + 3, size - 6, size - 6, darkened(col, learned ? 0.8 : 0.9));
      if (learned) skillIcon(g, [x + size / 2, y + size / 2], size / 2, skill, info.metal, col);
      else { g.rect(x + 3, y + 3, size - 6, size - 6, [0, 0, 0, 0.45]); padlock([x + size / 2, y + size / 2]); }
      const cd = learned ? slots.cooldown(skill) : 0;
      if (cd > 0) g.rect(x + 1, y + 1, size - 2, (size - 2) * cd, [0, 0, 0, 0.62]);
      const left = learned ? slots.secondsLeft(skill) : 0;   // L45: cuánto falta, en el medio del cuadro
      if (left > 0) text(left < 1 ? left.toFixed(1) : String(Math.ceil(left)), x + size / 2, y + size / 2 + 6, 17, [1, 1, 1, 0.95], 3);
    }
    g.frame(x, y, size, size, alpha(active ? GOLD_LIGHT : GOLD, active ? 0.95 : 0.7), active ? 2 : 1.4);
    const tw = Math.max(22, key.length * 8 + 8), tx = x + size / 2 - tw / 2, ty = y + size - 7;
    g.rect(tx, ty, tw, 15, [0.02, 0.022, 0.03, 0.92]);
    g.frame(tx, ty, tw, 15, alpha(GOLD, 0.55), 1);
    text(key, tx + tw / 2, ty + 12, 11, [1, 1, 1, learned || !skill ? 0.9 : 0.45]);
  }
  function padlock(c) {
    g.arc([c[0], c[1] - 3], 5, Math.PI, Math.PI * 2, [0.85, 0.8, 0.65, 0.8], 2);
    g.rect(c[0] - 7, c[1] - 2, 14, 11, [0.85, 0.8, 0.65, 0.8]);
  }
  function text(s, x, y, size, col, outline = 0) {
    ctx.font = `600 ${size}px system-ui,sans-serif`; ctx.textAlign = 'center';
    if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = css(col); ctx.fillText(s, x, y);
  }

  function portrait() {
    const c = PORTRAIT_C, R = PORTRAIT_R;
    g.circle(c, R + 2, [0.02, 0.022, 0.03, 0.95]);
    // silueta de hombros y cabeza (en Godot, el personaje en vivo)
    ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createRadialGradient(c[0], c[1] - 20, 10, c[0], c[1], R);
    grad.addColorStop(0, 'rgba(70,74,90,1)'); grad.addColorStop(1, 'rgba(18,20,28,1)');
    ctx.fillStyle = grad; ctx.fillRect(c[0] - R, c[1] - R, R * 2, R * 2);
    if (live?.ready) ctx.drawImage(live.canvas, c[0] - R, c[1] - R, R * 2, R * 2);
    else {
      g.circle([c[0], c[1] - 14], 22, [0.08, 0.085, 0.11]);
      ctx.beginPath(); ctx.ellipse(c[0], c[1] + 58, 52, 44, 0, Math.PI, Math.PI * 2); ctx.fillStyle = css([0.08, 0.085, 0.11]); ctx.fill();
    }
    ctx.restore();
    ring(g, c, R + 1, 5, GOLD);
    // experiencia: un tramo del 30 % de la vuelta sobre el círculo del nivel, que se llena en el sentido del reloj
    const frac = progress.level >= MAX_LEVEL ? 1 : Math.min(Math.max(progress.xp / Math.max(xpForNext(progress.level), 1), 0), 1);
    const xr = R + 9;
    g.arc(c, xr, XP_START - 0.04, XP_START + XP_SPAN + 0.04, alpha(GOLD, 0.8), 8);
    g.arc(c, xr, XP_START, XP_START + XP_SPAN, [0.03, 0.03, 0.045, 0.95], 5.5);
    if (frac > 0) g.arc(c, xr, XP_START, XP_START + XP_SPAN * frac, [0.95, 0.8, 0.35], 4);
    const lv = [c[0] + 51, c[1] + 53];
    g.circle(lv, 18, [0.05, 0.05, 0.07, 0.95]);
    ring(g, lv, 18, 3, GOLD);
    text(String(progress.level), lv[0], lv[1] + 6, 17, [1, 1, 1, 0.95]);
    const free = progress.pointsFree();
    if (free > 0) {
      const pb = [c[0] - 51, c[1] + 53];
      g.circle(pb, 17, [0.95, 0.78, 0.3, 0.95]);
      ring(g, pb, 17, 2.5, GOLD_LIGHT);
      text(`+${free}`, pb[0], pb[1] + 5.5, 14, [0.1, 0.07, 0.02]);
    }
  }

  function skills() {
    let x = ROW_X;
    MAIN_SLOTS.forEach((slot, n) => {
      box(x, ROW_Y, BOX, progress.slots[slot], keyName(progress.keys[slot]));
      box(x, LOW_Y, BOX, progress.slots[LOW_SLOTS[n]], keyName(progress.keys[LOW_SLOTS[n]]));
      x += BOX + BOX_GAP;
    });
    x += 8;
    const y = (ROW_Y + LOW_Y + BOX - BASIC) / 2;
    for (const slot of BASIC_SLOTS) { box(x, y, BASIC, progress.slots[slot], keyName(progress.keys[slot])); x += BASIC + 8; }
    box(x, y, BASIC, COIN, keyName(progress.coinKey));
  }

  function bar(y, h, frac, trailFrac, fill, label) {
    g.rect(BAR_X, y, BAR_W, h, [0.02, 0.022, 0.03, 0.9]);
    if (trailFrac > frac) g.rect(BAR_X, y, BAR_W * trailFrac, h, [1, 1, 1, 0.9]);
    if (frac > 0) {
      const w = BAR_W * frac;
      g.rect(BAR_X, y, w, h, darkened(fill, 0.3));
      g.rect(BAR_X, y, w, h * 0.6, fill);
      g.rect(BAR_X, y, w, h * 0.28, alpha(lightened(fill, 0.45), 0.5));
    }
    g.frame(BAR_X, y, BAR_W, h, alpha(GOLD, 0.6), 1.2);
    text(label, BAR_X + BAR_W / 2, y + h - 6, 13, [1, 1, 1, 0.97], 4);
  }
  function bars() {
    const hp = Math.min(Math.max(vitals.health / 100, 0), 1);
    const green = hp >= 0.3 ? GREEN : GREEN.map((v, i) => v + ([0.85, 0.15, 0.1][i] - v) * (0.6 + 0.4 * Math.sin(time * 8)));
    bar(120, 22, hp, Math.min(trail / 100, 1), green, `${Math.ceil(trail)} / 100`);
    const sp = Math.min(Math.max(vitals.stamina / vitals.max, 0), 1);
    bar(146, 18, sp, sp, vitals.exhausted ? TIRED : BLUE, vitals.exhausted ? 'Sin aliento' : `${Math.ceil(vitals.stamina)} / ${vitals.max}`);
  }

  // Íconos flotando sobre la barra, de izquierda a derecha: borde verde si es bueno y rojo si es malo, el símbolo del
  // metal, una sombra que baja con el tiempo y los segundos que quedan (ability_hud.gd _draw_effects).
  function drawEffects() {
    let x = ROW_X;
    for (const fx of effects?.list() ?? []) {
      const y = -EFFECT - 4, col = colorOf(fx.metal);
      g.rect(x, y, EFFECT, EFFECT, [0.04, 0.045, 0.06, 0.92]);
      g.rect(x + 2, y + 2, EFFECT - 4, EFFECT - 4, darkened(col, 0.78));
      metalGlyph(g, fx.metal, [x + EFFECT / 2, y + EFFECT / 2 - 2], EFFECT * 0.3, lightened(col, 0.3), 2);
      if (fx.left >= 0 && fx.total > 0) {
        const gone = 1 - Math.min(Math.max(fx.left / fx.total, 0), 1);
        g.rect(x + 1, y + 1, EFFECT - 2, (EFFECT - 2) * gone, [0, 0, 0, 0.55]);
        text(fx.left < 10 ? fx.left.toFixed(1) : String(Math.ceil(fx.left)), x + EFFECT / 2, y + EFFECT - 4, 9, [1, 1, 1, 0.95], 3);
      }
      g.frame(x, y, EFFECT, EFFECT, fx.buff ? [0.35, 0.85, 0.4] : [0.9, 0.3, 0.25], 2);
      x += EFFECT + 4;
    }
  }

  return {
    canvas,
    update(real) {
      time += real;
      // la vida "fantasma" baja despacio tras un golpe
      if (vitals.health < last) trailHold = 0.7;
      last = vitals.health;
      trailHold -= real;
      if (vitals.health > trail) trail = vitals.health;
      else if (trailHold <= 0) trail = Math.max(vitals.health, trail - real * Math.max(20, (trail - vitals.health) * 2.5));
      const s = Math.min(Math.max(Math.min(innerWidth / FULL[0], innerHeight / FULL[1]), 0.5), 1), dpr = devicePixelRatio || 1;
      const cw = Math.round(W * s * dpr), ch = Math.round((H + TOP) * s * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw; canvas.height = ch;
        canvas.style.width = `${W * s}px`; canvas.style.height = `${(H + TOP) * s}px`;
      }
      ctx.setTransform(s * dpr, 0, 0, s * dpr, 0, TOP * s * dpr);
      ctx.clearRect(0, -TOP, W, H + TOP);
      // placa tenue detrás de las habilidades y las barras
      g.rect(ROW_X - 8, 2, W - ROW_X + 8, H - 2, [0.03, 0.035, 0.05, 0.55]);
      g.frame(ROW_X - 8, 2, W - ROW_X + 8, H - 2, alpha(GOLD, 0.35), 1);
      portrait(); skills(); bars(); drawEffects();
    },
  };
}
