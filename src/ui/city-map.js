// Minimapa y brújula (L23), migrados de Godot tal como estaban (city_map.gd y compass_bar.gd), sin misiones ni el mapa
// grande (M):
//  - al cargar Luthadel se saca una foto cenital de la ciudad entera (cámara ortogonal, sin niebla, con luz pareja) en
//    tono de pergamino; el minimapa, arriba a la derecha, muestra la zona alrededor del jugador con el norte arriba, una
//    flecha que mira hacia donde mirás y, debajo, el nombre del barrio (o "Fuera de la muralla");
//  - la brújula, arriba al centro: N, E, S y O según hacia dónde mira la cámara.
//   const map = createCityMap({ renderer, scene, city, player });   cada cuadro: map.update()
import * as THREE from 'three';
import { district, inside } from '../world/city-plan.js';
import { css, GOLD, GOLD_LIGHT } from './glyphs.js';

const MAP_CENTER = [-8, -19], MAP_SIZE = 1000, MAP_PX = 2048;   // centro (XZ) y lado de la foto en metros; píxeles
const MINI_SIZE = 220, MINI_METERS = 180, MARGIN = 16;
const PAPER = [0.86, 0.79, 0.64];
const COMPASS = [560, 34], SPAN = Math.PI * 0.75;   // la tira abarca 135°
const CARDINALS = [['N', 0], ['E', -Math.PI / 2], ['S', Math.PI], ['O', Math.PI / 2]];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** La foto cenital de la ciudad, ya en pergamino (un canvas de MAP_PX). */
function capture(renderer, scene, city) {
  const cam = new THREE.OrthographicCamera(-MAP_SIZE / 2, MAP_SIZE / 2, MAP_SIZE / 2, -MAP_SIZE / 2, 1, 2000);
  cam.position.set(MAP_CENTER[0], 900, MAP_CENTER[1]);
  cam.up.set(0, 0, -1);   // el norte (-Z) arriba
  cam.lookAt(MAP_CENTER[0], 0, MAP_CENTER[1]);
  const rt = new THREE.WebGLRenderTarget(MAP_PX, MAP_PX);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  // sin niebla ni partículas, con todas las casas y una luz pareja para que se lea
  const fog = scene.fog, bg = scene.background, hidden = [];
  scene.fog = null; scene.background = new THREE.Color(0.1, 0.09, 0.08);
  scene.traverse((o) => { if (o.visible && (o.isPoints || o.isSprite)) { hidden.push(o); o.visible = false; } });
  const undoCity = city?.showAll() ?? (() => {});
  const light = new THREE.AmbientLight(new THREE.Color(0.9, 0.84, 0.74), 1.3);
  scene.add(light);
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.remove(light);
  undoCity();
  for (const o of hidden) o.visible = true;
  scene.fog = fog; scene.background = bg;
  const px = new Uint8Array(MAP_PX * MAP_PX * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, MAP_PX, MAP_PX, px);
  rt.dispose();
  // pergamino (PARCHMENT_SHADER, sin viñeta): mitad sepia, más claro; y la imagen al derecho (el GL la da de abajo arriba)
  const out = document.createElement('canvas');
  out.width = out.height = MAP_PX;
  const ctx = out.getContext('2d'), img = ctx.createImageData(MAP_PX, MAP_PX), d = img.data;
  for (let y = 0; y < MAP_PX; y++) {
    const src = (MAP_PX - 1 - y) * MAP_PX * 4, dst = y * MAP_PX * 4;
    for (let x = 0; x < MAP_PX * 4; x += 4) {
      const r = px[src + x] / 255, g = px[src + x + 1] / 255, b = px[src + x + 2] / 255, l = r * 0.3 + g * 0.59 + b * 0.11;
      d[dst + x] = Math.min(255, ((r + (l * 1.18 - r) * 0.45) * 1.25 + 0.04) * 255);
      d[dst + x + 1] = Math.min(255, ((g + (l - g) * 0.45) * 1.25 + 0.03) * 255);
      d[dst + x + 2] = Math.min(255, ((b + (l * 0.78 - b) * 0.45) * 1.25 + 0.01) * 255);
      d[dst + x + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function createCityMap({ renderer, scene, city, player }) {
  const layer = (style) => { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;pointer-events:none;z-index:5;${style}`; document.body.appendChild(c); return c; };
  const mini = city ? layer(`top:${MARGIN}px;right:${MARGIN}px;border:3px solid ${css([0.55, 0.42, 0.22])};border-radius:4px;background:#14120f`) : null;
  const label = city ? document.createElement('div') : null;
  if (label) {
    label.style.cssText = `position:fixed;top:${MARGIN + MINI_SIZE + 10}px;right:${MARGIN}px;width:${MINI_SIZE}px;text-align:right;pointer-events:none;z-index:5;`
      + `font:600 13px system-ui,sans-serif;color:${css(PAPER)};text-shadow:0 0 3px #000,0 0 3px #000`;
    document.body.appendChild(label);
  }
  const compass = layer('top:10px;left:50%;transform:translateX(-50%)');
  let photo = null, frames = 0, last = '';

  const size = (c, w, h) => {
    const dpr = devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = `${w}px`; c.style.height = `${h}px`; }
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    return ctx;
  };

  function drawMini(x, z, yaw) {
    const ctx = size(mini, MINI_SIZE, MINI_SIZE);
    if (photo) {
      // la foto en metros: MINI_METERS caben en MINI_SIZE px, con el jugador al centro
      const k = MAP_PX / MAP_SIZE, half = (MINI_METERS / 2) * k;
      const u = (x - MAP_CENTER[0] + MAP_SIZE / 2) * k, v = (z - MAP_CENTER[1] + MAP_SIZE / 2) * k;
      ctx.drawImage(photo, u - half, v - half, half * 2, half * 2, 0, 0, MINI_SIZE, MINI_SIZE);
    }
    // la flecha del jugador, hacia donde mira
    const s = 13;
    ctx.save(); ctx.translate(MINI_SIZE / 2, MINI_SIZE / 2); ctx.rotate(-yaw);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.62, s * 0.7); ctx.lineTo(0, s * 0.3); ctx.lineTo(-s * 0.62, s * 0.7); ctx.closePath();
    ctx.fillStyle = css([0.85, 0.12, 0.08]); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = css([1, 0.93, 0.8]); ctx.stroke();
    ctx.restore();
    ctx.font = '600 14px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = css(PAPER);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText('N', MINI_SIZE / 2, 18); ctx.fillText('N', MINI_SIZE / 2, 18);
    const name = inside(x, z) ? district(x, z).name : 'Fuera de la muralla';
    if (name !== last) label.textContent = last = name;
  }

  function drawCompass(yaw) {
    const [w, h] = COMPASS, ctx = size(compass, w, h);
    ctx.fillStyle = css([0.05, 0.04, 0.03, 0.55]); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(GOLD); ctx.fillRect(0, h - 1, w, 1);
    ctx.fillStyle = css(GOLD_LIGHT); ctx.fillRect(w / 2 - 1, h - 6, 2, 6);
    ctx.font = '18px system-ui,sans-serif'; ctx.textAlign = 'center';
    for (const [t, a] of CARDINALS) {
      const rel = wrap(a - yaw);
      if (Math.abs(rel) > SPAN / 2) continue;
      ctx.fillText(t, w / 2 - rel / (SPAN / 2) * w / 2, 22);
    }
  }

  return {
    /** La foto ya está sacada (para los chequeos). */
    get ready() { return !!photo; },
    update() {
      if (!player) return;
      const p = player.ctl.position, yaw = player.look.y;
      // la foto, una sola vez y unos cuadros después de cargar (con la ciudad ya armada)
      if (city && !photo && ++frames > 5) photo = capture(renderer, scene, city);
      if (mini) drawMini(p.x, p.z, yaw);
      drawCompass(yaw);
    },
  };
}
