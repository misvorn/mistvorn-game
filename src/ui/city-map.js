// Minimapa y brújula (L23), migrados de Godot tal como estaban (city_map.gd y compass_bar.gd), sin misiones ni el mapa
// grande (M):
//  - al cargar Luthadel se saca una foto cenital de la ciudad entera (cámara ortogonal, sin niebla, con luz pareja) en
//    tono de pergamino; el minimapa, arriba a la derecha, muestra la zona alrededor del jugador con el norte arriba, una
//    flecha que mira hacia donde mirás y, debajo, el nombre del barrio (o "Fuera de la muralla");
//  - la brújula, arriba al centro: N, E, S y O según hacia dónde mira la cámara.
// G9: con el estilo de la barra y la esquina (L16, L21): el minimapa redondo con aro dorado, la foto en tinta y papel
// viejo (oscura, que no encandila de noche), la flecha dorada con su cono de vista, la N en una medalla sobre el aro y
// el barrio en una placa; la brújula, un panel de esquinas cortadas con marcas cada 15° y los rumbos intermedios.
// L38: `marks()` (los alománticos que marca Cazar, del bronce) son puntos del color del bronce en el minimapa y la brújula.
// L58: el mapa grande (M): Luthadel entera sobre la misma foto, con los lugares con nombre (`places`) y dónde estás; un
// clic te lleva ahí al instante (`travel(x, z)`). M o Escape lo cierran. Abierto suelta el mouse (`onToggle(abierto)`).
// L61: encima, los nombres del plano de Nazh (barrios, calles, torreones, cantones, puertas, plazas) con su ícono.
//   const map = createCityMap({ renderer, scene, city, player, marks, places, travel, onToggle });   cada cuadro: map.update()
import * as THREE from 'three';
import { district, gates, inside } from '../world/city-plan.js';
import { CAMON, CANTONS, DOCKS, GARRISON, HILL, KEEPS, MARKET, RITE_HOUSE, SQUARES, WORKSHOP } from '../world/places.js';
import { css, pen, ring, alpha, GOLD, GOLD_LIGHT } from './glyphs.js';
import { METALS } from '../allomancy/metals.js';

// (L58: la foto cubre todo el mapa grande, de Kredik Shaw a la aldea del sur y del foso al río: 2 px por metro)
const MAP_CENTER = [250, 160], MAP_SIZE = 2600, MAP_PX = 3600;   // centro (XZ) y lado de la foto en metros; píxeles (L61: la ciudad calcada, el lago, el foso y la aldea)
const MINI_SIZE = 220, MINI_METERS = 180, MARGIN = 16, PAD = 14;   // PAD: lugar para el aro y la medalla de la N
const PAPER = [0.86, 0.79, 0.64], INK = [0.09, 0.08, 0.065], OLD_PAPER = [0.66, 0.58, 0.44];
const PANEL_TOP = [0.085, 0.09, 0.11, 0.9], PANEL_BOTTOM = [0.03, 0.033, 0.045, 0.9];
const ROOM_METERS = 400, ROOM_PX = 1600, ROOM_MINI = 60, ROOM_RETAKE = 120;   // LG15: la foto de una sala, y cuánto muestra el minimapa ahí (m)
const MARK = [0.85, 0.65, 0.3];   // Cazar (compass_bar.gd)
const TIN = [0.82, 0.86, 0.7], COPPER = [0.78, 0.47, 0.3], FOE = [0.95, 0.93, 0.88];   // LG15: estaño y cobre (metals.js), los que ves (Gabi: en blanco)
const LOCKED = [0.95, 0.15, 0.12];   // LG15: el seleccionado con la ruedita
const PRISM = ['#ff6b6b', '#ffd36b', '#8bff8b', '#6bd7ff', '#b48bff', '#ff6b6b'];   // LG15: el borde de un nacido de la bruma
const METAL_RGB = (m) => [...(METALS[m]?.color ?? [0.8, 0.8, 0.8]), 1];
/** L58: el mapa grande muestra la foto entera; con la rueda se acerca hasta BIG_MIN m de lado. */
/** El cursor del mapa grande: una flecha dorada con borde oscuro (la punta en 2, 2). */
const POINTER = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26"><path d="M2 2 L2 20 L7 15 L11 23 L14.5 21.5 L10.5 13.5 L17.5 13.5 Z" fill="#f2dba8" stroke="#140f08" stroke-width="1.6" stroke-linejoin="round"/><path d="M4.5 6.5 L4.5 15 L7.5 12" fill="none" stroke="#b89e72" stroke-width="1"/></svg>')}") 2 2, pointer`;
const BIG_MARGIN = 40, BIG_MIN = 80, ZOOM_STEP = 1.25;

/** L61: los nombres del plano de Nazh, con el ícono de su clase (como la leyenda del atlas): [nombre, x, z, clase]. Los
 *  barrios y las calles van en letra grande, sin ícono. */
const PLAN_LABELS = () => [
  ...[['Ashwarrens', -598, -218], ['Aspen Row', -530, -193], ['The Twists', -348, -82], ['Distrito de los Hoteles', -423, 57],
    ['Puerta Vieja', -192, 250], ['Distrito Comercial', -62, 482], ['The Cracks', 327, 532], ['Sootwarrens', 640, -205],
    ['Blockstreet', 852, 37], ['Distrito Industrial', 752, 282], ['Southbridge', 627, 432], ['Brassgate', 795, 587]].map((l) => [...l, 'barrio']),
  ...[['Kenton Street', -63, -212], ['Canal Street', -387, 137], ['Río Channerel', 95, -380]].map((l) => [...l, 'calle']),
  ['Kredik Shaw', HILL[0], HILL[1], 'palacio'],
  ...KEEPS.map((k) => [k.name, k.x, k.z, 'torreon']),
  ...CANTONS.map((k) => [k.name, k.x, k.z, 'canton']),
  ...gates().map((g) => [g.name, g.x, g.z, 'puerta']),
  ['Plaza de la Fuente', 0, 0, 'plaza'], ...SQUARES.map((q) => [q.name, q.x, q.z, 'plaza']),
  ['Mercado skaa', MARKET[0], MARKET[1], 'tienda'], ['Tienda de Clubs', WORKSHOP[0], WORKSHOP[1], 'refugio'],
  ['Escondite de Camon', CAMON.x, CAMON.z, 'refugio'],
  ...[GARRISON, DOCKS, RITE_HOUSE].map((l) => [l.name, l.x, l.z, 'interes']),
];

/** El ícono de cada clase, en (x, y), de lado ~10 px. */
function icon(ctx, kind, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(8,6,4,.9)'; ctx.fillStyle = css(GOLD_LIGHT);
  ctx.beginPath();
  if (kind === 'puerta') { ctx.rect(-5, -4, 10, 8); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 4, 2.5, Math.PI, 0); ctx.fillStyle = 'rgba(8,6,4,.9)'; ctx.fill(); }
  else if (kind === 'torreon') { ctx.moveTo(-4, 6); ctx.lineTo(-4, -6); ctx.lineTo(-2, -6); ctx.lineTo(-2, -4); ctx.lineTo(0, -4); ctx.lineTo(0, -6); ctx.lineTo(2, -6); ctx.lineTo(2, -4); ctx.lineTo(4, -4); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'palacio') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3 : 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'canton') { ctx.moveTo(0, -6); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'refugio') { ctx.moveTo(-5, 5); ctx.lineTo(-5, -1); ctx.lineTo(0, -6); ctx.lineTo(5, -1); ctx.lineTo(5, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'plaza') { ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = css(GOLD_LIGHT); ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.stroke(); }
  else if (kind === 'tienda') { ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,6,4,.9)'; ctx.fill(); }
  else { ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }   // punto de interés
  ctx.restore();
}

/** La foto cenital de la ciudad, ya en pergamino (un canvas de MAP_PX). */
function capture(renderer, scene, city, A) {   // A: { c: [x, z], s: lado en m, px } (LG15: en las salas, la sala)
  const cam = new THREE.OrthographicCamera(-A.s / 2, A.s / 2, A.s / 2, -A.s / 2, 1, 2000);
  cam.position.set(A.c[0], 900, A.c[1]);
  cam.up.set(0, 0, -1);   // el norte (-Z) arriba
  cam.lookAt(A.c[0], 0, A.c[1]);
  const rt = new THREE.WebGLRenderTarget(A.px, A.px);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  // sin niebla ni partículas, con todas las casas y una luz pareja para que se lea
  // (F42: la niebla se pone en cero, no se saca: sin ella three compila otra vez cada material de la ciudad)
  const fog = scene.fog?.density, bg = scene.background, hidden = [];
  if (scene.fog) scene.fog.density = 0;
  scene.background = new THREE.Color(0.1, 0.09, 0.08);
  scene.traverse((o) => { if (o.visible && (o.isPoints || o.isSprite || o.userData.noMap)) { hidden.push(o); o.visible = false; } });   // (LG15: noMap, la vista de los guardias)
  const undoCity = city?.showAll() ?? (() => {});
  const light = new THREE.AmbientLight(new THREE.Color(0.9, 0.84, 0.74), 1.3);
  scene.add(light);
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.remove(light);
  undoCity();
  for (const o of hidden) o.visible = true;
  if (scene.fog) scene.fog.density = fog;
  scene.background = bg;
  const px = new Uint8Array(A.px * A.px * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, A.px, A.px, px);
  rt.dispose();
  // G9: tinta sobre papel viejo (la luz de la foto va de INK a OLD_PAPER, con algo de su color); y la imagen al
  // derecho (el GL la da de abajo arriba)
  const out = document.createElement('canvas');
  out.width = out.height = A.px;
  const ctx = out.getContext('2d'), img = ctx.createImageData(A.px, A.px), d = img.data;
  for (let y = 0; y < A.px; y++) {
    const src = (A.px - 1 - y) * A.px * 4, dst = y * A.px * 4;
    for (let x = 0; x < A.px * 4; x += 4) {
      const c = [px[src + x] / 255, px[src + x + 1] / 255, px[src + x + 2] / 255];
      // los techos (color fuerte) en tinta, el suelo en papel: así se leen las manzanas
      const sat = Math.max(...c) - Math.min(...c), lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      const l = Math.min(1, Math.max(0, (lum - 0.18) / 0.42 - sat * 1.2));
      for (let k = 0; k < 3; k++) d[dst + x + k] = 255 * Math.min(1, (INK[k] + (OLD_PAPER[k] - INK[k]) * l) * 0.85 + c[k] * 0.15 * l);
      d[dst + x + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function createCityMap({ renderer, scene, city, player, marks = () => [], places = [], travel = null, onToggle = () => {} }) {
  const layer = (style) => { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;pointer-events:none;z-index:5;${style}`; document.body.appendChild(c); return c; };
  const mini = player ? layer(`top:${MARGIN - PAD}px;right:${MARGIN - PAD}px`) : null;
  const label = city ? document.createElement('div') : null;
  if (label) {
    // la placa del barrio, centrada bajo el aro, con las esquinas cortadas como los paneles
    label.style.cssText = `position:fixed;top:${MARGIN + MINI_SIZE + 18}px;right:${MARGIN + MINI_SIZE / 2}px;transform:translateX(50%);`
      + 'pointer-events:none;z-index:5;white-space:nowrap;padding:3px 14px 4px;font:600 12px system-ui,sans-serif;letter-spacing:.08em;'
      + `text-transform:uppercase;color:${css(GOLD_LIGHT)};background:linear-gradient(${css(PANEL_TOP)},${css(PANEL_BOTTOM)});`
      + `box-shadow:inset 0 0 0 1px ${css(GOLD, 0.75)};clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 50%,calc(100% - 7px) 100%,7px 100%,0 50%)`;
    document.body.appendChild(label);
  }
  // LG15 (Gabi, 2026-12-18): la brújula vive en el aro del minimapa (también en las salas, como afuera) y arriba al centro queda libre
  let area = city ? { c: MAP_CENTER, s: MAP_SIZE, px: MAP_PX } : null;   // (en las salas: ROOM_METERS alrededor de donde arrancás)
  const miniM = () => (city ? MINI_METERS : ROOM_MINI);   // (m que muestra el minimapa)
  // L58: el mapa grande, a pantalla completa; recibe el mouse (para el clic que viaja)
  const big = player && city ? layer('inset:0;z-index:22;display:none;pointer-events:auto;background:rgba(6,5,4,.82)') : null;
  if (big) { big.style.cursor = POINTER; big.dataset.map = 'grande'; }
  let bigOpen = false, hover = null;
  const labels = PLAN_LABELS();
  const view = { c: [...MAP_CENTER], s: MAP_SIZE };   // lo que se ve: centro y lado en metros (zoom)
  let drag = null;   // arrastrando: dónde empezó y si ya se movió (así no viaja al soltar)
  let photo = null, frames = 0, last = '';

  const size = (c, w, h) => {
    const dpr = devicePixelRatio || 1;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = `${w}px`; c.style.height = `${h}px`; }
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    return ctx;
  };

  function drawMini(x, z, yaw) {
    const W = MINI_SIZE + PAD * 2, R = MINI_SIZE / 2, c = [W / 2, W / 2];
    const ctx = size(mini, W, W), g = pen(ctx);
    ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = css(INK); ctx.fillRect(0, 0, W, W);
    if (photo) {
      // la foto en metros: MINI_METERS caben en MINI_SIZE px, con el jugador al centro
      const k = area.px / area.s, half = (miniM() / 2) * k;
      const u = (x - area.c[0] + area.s / 2) * k, v = (z - area.c[1] + area.s / 2) * k;
      ctx.drawImage(photo, u - half, v - half, half * 2, half * 2, PAD, PAD, MINI_SIZE, MINI_SIZE);
    }
    const shade = ctx.createRadialGradient(c[0], c[1], R * 0.55, c[0], c[1], R);   // los bordes se hunden en la sombra
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, W);
    // el cono de vista y la flecha, hacia donde mirás
    ctx.translate(c[0], c[1]); ctx.rotate(-yaw);
    const cone = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    cone.addColorStop(0, css(GOLD_LIGHT, 0.32)); cone.addColorStop(1, css(GOLD_LIGHT, 0));
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 58, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.closePath(); ctx.fillStyle = cone; ctx.fill();
    const s = 11;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.62, s * 0.7); ctx.lineTo(0, s * 0.3); ctx.lineTo(-s * 0.62, s * 0.7); ctx.closePath();
    ctx.fillStyle = css(GOLD_LIGHT); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(10,8,5,.9)'; ctx.stroke();
    ctx.restore();
    drawMarks(ctx, g, c, R, x, z);
    ring(g, c, R + 1, 5, GOLD);
    // LG15 (Gabi, 2026-12-18): las medallas de N, E, S y O sobre el aro (el minimapa queda fijo, con el norte arriba); la N, dorada y más grande
    ctx.textAlign = 'center';
    for (const [t, ax, ay] of [['E', 1, 0], ['S', 0, 1], ['O', -1, 0], ['N', 0, -1]]) {
      const north = t === 'N', rr = north ? 11 : 9, m = [c[0] + ax * (R + 1), c[1] + ay * (R + 1)];
      g.circle(m, rr, [0.05, 0.05, 0.07, 0.95]);
      ring(g, m, rr, north ? 2 : 1.5, north ? GOLD : alpha(GOLD, 0.7));
      ctx.font = north ? '700 12px system-ui,sans-serif' : '700 10px system-ui,sans-serif'; ctx.fillStyle = north ? css(GOLD_LIGHT) : css(PAPER, 0.85);
      ctx.fillText(t, m[0], m[1] + (north ? 4.5 : 3.6));
    }
    if (!label) return;
    const name = inside(x, z) ? district(x, z).name : 'Fuera de la muralla';
    if (name !== last) label.textContent = last = name;
  }

  /** LG15 (Gabi, 2026-12-18): la gente en el minimapa, sutil (map-marks.js): nubes de cobre, huellas, puntos brumosos (estaño), los que
   *  ves (rojo), bronce y la mira de la Marca del cazador. Fuera del minimapa solo el bronce y la marca, en el borde. */
  function drawMarks(ctx, g, c, R, x, z) {
    const k = MINI_SIZE / miniM(), list = marks(), t = performance.now() / 1000;
    const at = (m) => [c[0] + (m.x - x) * k, c[1] + (m.z - z) * k];
    const edge = (p) => { const dx = p[0] - c[0], dz = p[1] - c[1], d = Math.hypot(dx, dz); return d < R - 4 ? p : d > 0 ? [c[0] + dx / d * (R - 6), c[1] + dz / d * (R - 6)] : null; };
    const inside = (p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < R - 4;
    ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, Math.PI * 2); ctx.clip();
    for (const m of list) {
      const p = at(m);
      if (m.kind === 'cloud') {   // la nube de cobre: un círculo tenue
        ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(m.r * k, 4), 0, Math.PI * 2);
        ctx.fillStyle = css(COPPER, 0.12); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = css(COPPER, 0.4); ctx.stroke();
      } else if (m.kind === 'step' && inside(p)) g.circle(p, 1.5, alpha(TIN, 0.25 + 0.45 * (1 - m.age)));   // las huellas
      else if (m.kind === 'heard' && inside(p)) {   // oído o percibido: brumoso
        const h = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 7);
        h.addColorStop(0, css(TIN, 0.55)); h.addColorStop(1, css(TIN, 0));
        ctx.fillStyle = h; ctx.fillRect(p[0] - 7, p[1] - 7, 14, 14);
      } else if (m.kind === 'seen' && inside(p)) {   // los que ves: blancos; alománticos descubiertos, con el borde de su metal
        const r = m.big ? 4 : 2.8;
        if (m.prism) {   // nacido de la bruma: un borde prismático que gira despacio
          const cg = ctx.createConicGradient(t * 0.8, p[0], p[1]);
          PRISM.forEach((col, i) => cg.addColorStop(i / (PRISM.length - 1), col));
          ctx.beginPath(); ctx.arc(p[0], p[1], r + 2, 0, Math.PI * 2); ctx.fillStyle = cg; ctx.fill();
        } else if (m.metals?.length) g.circle(p, r + 2, METAL_RGB(m.metals[0]));
        else g.circle(p, r + 1, [0.06, 0.05, 0.05, 0.85]);
        g.circle(p, r, FOE);
      }
    }
    ctx.restore();
    for (const m of list) {
      const p = edge(at(m));
      if (!p) continue;
      if (m.kind === 'bronze') {   // bronce: un punto que late suave
        const beat = 0.5 + 0.5 * Math.sin(t * 4);
        g.circle(p, 3.5, alpha(MARK, 0.9)); ring(g, p, 5 + beat * 2, 1, alpha(MARK, 0.35 * (1 - beat)));
      } else if (m.kind === 'locked') {   // el seleccionado con la ruedita: un punto rojo en el medio (Gabi)
        g.circle(p, 4.2, [0.06, 0.05, 0.05, 0.85]); g.circle(p, 3.4, FOE); g.circle(p, 2.1, LOCKED);
      } else if (m.kind === 'mark') {   // la Marca del cazador: una mira
        ctx.lineWidth = 1.3; ctx.strokeStyle = css(TIN, 0.95);
        ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(p[0] + dx * 3.5, p[1] + dy * 3.5); ctx.lineTo(p[0] + dx * 9, p[1] + dy * 9); }
        ctx.stroke();
      }
    }
  }

  /** L58: el cuadrado del mapa grande en la pantalla: [izquierda, arriba, lado] en px. */
  function bigRect() {
    const S = Math.max(Math.min(innerWidth, innerHeight) - BIG_MARGIN * 2, 100);
    return [(innerWidth - S) / 2, (innerHeight - S) / 2, S];
  }
  /** De un punto del mundo a la pantalla, y al revés (según el zoom). */
  function toScreen(x, z) {
    const [l, t, S] = bigRect();
    return [l + (x - view.c[0] + view.s / 2) / view.s * S, t + (z - view.c[1] + view.s / 2) / view.s * S];
  }
  function toWorld(sx, sy) {
    const [l, t, S] = bigRect();
    return [view.c[0] - view.s / 2 + (sx - l) / S * view.s, view.c[1] - view.s / 2 + (sy - t) / S * view.s];
  }
  /** Que lo que se ve no se salga de la foto. */
  function clampView() {
    view.s = Math.min(Math.max(view.s, BIG_MIN), MAP_SIZE);
    for (const k of [0, 1]) {
      const lo = MAP_CENTER[k] - MAP_SIZE / 2 + view.s / 2, hi = MAP_CENTER[k] + MAP_SIZE / 2 - view.s / 2;
      view.c[k] = Math.min(Math.max(view.c[k], lo), hi);
    }
  }
  const near = (sx, sy) => places.find(([, x, z]) => { const [px, py] = toScreen(x, z); return Math.hypot(px - sx, py - sy) < 9; });

  function drawBig() {
    const ctx = size(big, innerWidth, innerHeight), g = pen(ctx), [l, t, S] = bigRect();
    ctx.fillStyle = css(INK); ctx.fillRect(l, t, S, S);
    if (photo) {   // la foto (MAP_SIZE m alrededor de MAP_CENTER) en su lugar dentro del cuadro, con el zoom
      const [a, b] = toScreen(MAP_CENTER[0] - MAP_SIZE / 2, MAP_CENTER[1] - MAP_SIZE / 2), k = S / view.s * MAP_SIZE;
      ctx.save(); ctx.beginPath(); ctx.rect(l, t, S, S); ctx.clip(); ctx.drawImage(photo, a, b, k, k); ctx.restore();
    }
    ctx.lineWidth = 2; ctx.strokeStyle = css(GOLD); ctx.strokeRect(l, t, S, S);
    ctx.font = '600 12px system-ui,sans-serif'; ctx.textAlign = 'left';
    ctx.save(); ctx.beginPath(); ctx.rect(l, t, S, S); ctx.clip();   // (acercado, los lugares de afuera no se dibujan fuera del cuadro)
    const zoom = MAP_SIZE / view.s;   // los nombres chicos salen al acercar, así no se pisan
    for (const [name, x, z, kind] of labels) {
      const [px, py] = toScreen(x, z);
      if (kind === 'barrio' || kind === 'calle') {
        ctx.textAlign = 'center'; ctx.font = kind === 'barrio' ? `italic 600 ${Math.round(10 + zoom * 2)}px Georgia,serif` : 'italic 12px Georgia,serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,4,.8)'; ctx.strokeText(name, px, py);
        ctx.fillStyle = kind === 'barrio' ? 'rgba(214,150,120,.95)' : 'rgba(150,180,210,.95)'; ctx.fillText(name, px, py);
        continue;
      }
      icon(ctx, kind, px, py);
      if (zoom < 1.6 && kind !== 'palacio' && kind !== 'puerta' && kind !== 'torreon') continue;
      ctx.textAlign = 'left'; ctx.font = '600 11px system-ui,sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,4,.85)'; ctx.strokeText(name, px + 9, py + 4);
      ctx.fillStyle = css(PAPER); ctx.fillText(name, px + 9, py + 4);
    }
    // los lugares para viajar (zonas de prueba incluidas): un punto; el nombre, al pasar el mouse
    ctx.font = '600 12px system-ui,sans-serif'; ctx.textAlign = 'left';
    for (const [name, x, z] of places) {
      const [px, py] = toScreen(x, z), on = hover && hover[0] === name;
      g.circle([px, py], on ? 5 : 3, on ? GOLD_LIGHT : GOLD);
      if (!on) continue;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,4,.85)'; ctx.strokeText(name, px + 8, py + 4);
      ctx.fillStyle = css(GOLD_LIGHT); ctx.fillText(name, px + 8, py + 4);
    }
    ctx.restore();
    // vos: la flecha dorada, hacia donde mirás
    const p = player.ctl.position, [px, py] = toScreen(p.x, p.z), s = 10;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-player.look.y);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.62, s * 0.7); ctx.lineTo(0, s * 0.3); ctx.lineTo(-s * 0.62, s * 0.7); ctx.closePath();
    ctx.fillStyle = css(GOLD_LIGHT); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(10,8,5,.9)'; ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'center'; ctx.font = '600 13px system-ui,sans-serif'; ctx.fillStyle = css(GOLD_LIGHT);
    ctx.fillText('Mapa de Luthadel · clic: ir ahí · rueda: acercar · arrastrar: mover · M o Esc: cerrar', innerWidth / 2, t - 14);
    if (hover) ctx.fillText(hover[0], innerWidth / 2, t + S + 26);
  }
  function toggleBig(open = !bigOpen) {
    if (!big || open === bigOpen) return;
    bigOpen = open;
    big.style.display = open ? 'block' : 'none';
    hover = null;
    drag = null;
    if (open) { view.c = [...MAP_CENTER]; view.s = MAP_SIZE; document.exitPointerLock?.(); drawBig(); }
    onToggle(open);
  }
  /** Viaja al punto del mundo (x, z) y cierra el mapa. */
  function go(x, z) { travel?.(x, z); toggleBig(false); }
  if (big) {
    // (en la fase de captura: Escape cierra el mapa sin abrir también el menú)
    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey) return;
      if (e.code === 'KeyM' && !document.querySelector('.wp.open')) toggleBig();
      else if (e.code === 'Escape' && bigOpen) { toggleBig(false); e.stopImmediatePropagation(); }
    }, true);
    big.addEventListener('wheel', (e) => {   // acercar o alejar alrededor del puntero (el punto bajo el puntero queda quieto)
      e.preventDefault();
      const [x, z] = toWorld(e.clientX, e.clientY);
      view.s *= e.deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      clampView();
      const [x2, z2] = toWorld(e.clientX, e.clientY);
      view.c[0] += x - x2; view.c[1] += z - z2;
      clampView();
      drawBig();
    }, { passive: false });
    big.addEventListener('mousedown', (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, c: [...view.c], moved: false }; });
    big.addEventListener('mousemove', (e) => {
      if (drag && e.buttons & 1) {   // arrastrar mueve el mapa
        const [, , S] = bigRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        if (drag.moved) { view.c = [drag.c[0] - dx / S * view.s, drag.c[1] - dy / S * view.s]; clampView(); drawBig(); return; }
      }
      const n = near(e.clientX, e.clientY);
      if (n) hover = n;
      else { const [x, z] = toWorld(e.clientX, e.clientY); hover = [district(x, z) && inside(x, z) ? district(x, z).name : 'Fuera de la muralla', x, z]; }
      drawBig();
    });
    big.addEventListener('click', (e) => {
      if (drag?.moved) { drag = null; return; }   // (fue un arrastre, no un clic)
      drag = null;
      const [l, t, S] = bigRect();
      if (e.clientX < l || e.clientX > l + S || e.clientY < t || e.clientY > t + S) return toggleBig(false);   // afuera del cuadro: cierra
      const n = near(e.clientX, e.clientY);   // sobre un lugar, al lugar justo
      if (n) go(n[1], n[2]); else go(...toWorld(e.clientX, e.clientY));
    });
  }

  return {
    /** L58: el mapa grande (M). */
    get open() { return bigOpen; },
    toggle: toggleBig,
    toScreen,
    /** La foto ya está sacada (para los chequeos). */
    get ready() { return !!photo; },
    update() {
      if (!player) return;
      const p = player.ctl.position, yaw = player.look.y;
      // la foto, una sola vez y unos cuadros después de cargar (con la ciudad ya armada)
      ++frames;
      if (!photo && frames > 5) { area ??= { c: [p.x, p.z], s: ROOM_METERS, px: ROOM_PX }; photo = capture(renderer, scene, city, area); }
      // (LG15: en una sala, otra vez a los ~2 s: la primera a veces sale negra, con la sala todavía cargando)
      if (!city && frames === ROOM_RETAKE) photo = capture(renderer, scene, city, area);
      if (mini) drawMini(p.x, p.z, yaw);
      if (bigOpen) drawBig();
    },
  };
}
