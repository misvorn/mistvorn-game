// LG14 (Gabi): un fondo de ceniza cayendo y bruma en movimiento, en un canvas 2D (nada de WebGL ni WebGPU: se usa justo cuando la placa
// de video no está disponible). Dibuja a 30 cuadros por segundo y a lo sumo a WIDTH píxeles de ancho, para que ande sin aceleración.
//   const bg = createAshMist();   bg.canvas (lo ubica el CSS)   ·   bg.start()   ·   bg.stop()
// Con "reducir movimiento" en el sistema queda una imagen quieta.
const WIDTH = 1280, FRAME = 1000 / 30;
const TILE_W = 512, TILE_H = 256;
const SKY = ['#0b0d13', '#171b24', '#262b35'];   // de arriba hacia abajo: noche, y más clara donde se junta la bruma
// de atrás hacia adelante: a (opacidad), speed (anchos de pantalla por segundo), top y tall (en altos de pantalla), wide (anchos que ocupa la textura)
const MIST = [
  { a: 0.34, speed: 0.008, top: -0.1, tall: 0.85, wide: 1.7, bob: 0.02, rate: 0.11 },
  { a: 0.42, speed: -0.014, top: 0.2, tall: 0.85, wide: 2.1, bob: 0.03, rate: 0.17 },
  { a: 0.5, speed: 0.024, top: 0.5, tall: 0.65, wide: 2.6, bob: 0.025, rate: 0.23 },
];
const ASH = 150;

/** Ruido de valor que se repite cada `n` celdas a lo ancho (así la textura empalma consigo misma). */
function noise(n, rows) {
  const v = Float32Array.from({ length: n * (rows + 1) }, () => Math.random()), ease = (x) => x * x * (3 - 2 * x);
  return (x, y) => {
    const i = Math.floor(x), j = Math.min(Math.floor(y), rows - 1), fx = ease(x - i), fy = ease(y - j), a = i % n, b = (i + 1) % n;
    const top = v[j * n + a] * (1 - fx) + v[j * n + b] * fx, low = v[(j + 1) * n + a] * (1 - fx) + v[(j + 1) * n + b] * fx;
    return top * (1 - fy) + low * fy;
  };
}
function mistTile() {
  const c = document.createElement('canvas'); c.width = TILE_W; c.height = TILE_H;
  const g = c.getContext('2d'), img = g.createImageData(TILE_W, TILE_H);
  const octaves = [4, 8, 16, 32].map((n, i) => ({ n, rows: n / 2, at: noise(n, n / 2), w: 0.5 ** i / 1.875 }));
  for (let y = 0; y < TILE_H; y++) {
    const v = y / TILE_H, fade = Math.sin(Math.PI * v) ** 1.2;   // (arriba y abajo se deshace: no se ve el borde)
    for (let x = 0; x < TILE_W; x++) {
      let s = 0;
      for (const o of octaves) s += o.w * o.at(x / TILE_W * o.n, v * o.rows);
      const k = Math.min(Math.max((s - 0.34) / 0.4, 0), 1), p = (y * TILE_W + x) * 4;
      img.data[p] = 158; img.data[p + 1] = 165; img.data[p + 2] = 178;
      img.data[p + 3] = 255 * k * k * (3 - 2 * k) * fade;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createAshMist() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const tiles = MIST.map(mistTile);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // depth 0 (lejos: chica, lenta y tenue) a 1 (cerca)
  const ash = Array.from({ length: ASH }, () => { const depth = Math.random() ** 1.8; return { x: Math.random(), y: Math.random(), depth,
    size: 0.7 + 2.3 * depth, fall: 0.03 + 0.07 * depth, sway: 0.004 + 0.012 * Math.random(), rate: 0.4 + Math.random() * 0.9, phase: Math.random() * 6.28, grey: 95 + Math.random() * 85 }; });
  let raf = 0, last = 0, sky = null;

  function resize() {
    const k = Math.min(1, WIDTH / innerWidth);
    canvas.width = Math.max(Math.round(innerWidth * k), 1); canvas.height = Math.max(Math.round(innerHeight * k), 1);
    sky = g.createLinearGradient(0, 0, 0, canvas.height);
    SKY.forEach((c, i) => sky.addColorStop(i / (SKY.length - 1), c));
    draw(last / 1000);
  }
  function flakes(t, near) {
    const W = canvas.width, H = canvas.height;
    for (const f of ash) {
      if ((f.depth > 0.35) !== near) continue;
      const y = ((f.y + t * f.fall) % 1.06 - 0.03) * H, x = ((f.x + t * 0.006 + Math.sin(t * f.rate + f.phase) * f.sway) % 1 + 1) % 1 * W;
      g.globalAlpha = 0.35 + 0.5 * f.depth;
      g.fillStyle = `rgb(${f.grey},${f.grey},${f.grey + 4})`;
      g.beginPath(); g.ellipse(x, y, f.size, f.size * (0.45 + 0.35 * Math.abs(Math.sin(t * f.rate * 1.3 + f.phase))), t * f.rate * 0.6 + f.phase, 0, 6.2832); g.fill();
    }
  }
  function draw(t) {
    const W = canvas.width, H = canvas.height;
    g.globalAlpha = 1; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    MIST.forEach((m, i) => {
      if (i === 2) flakes(t, false);   // (la ceniza de atrás, entre la bruma)
      const w = Math.max(W, H) * m.wide, y = (m.top + Math.sin(t * m.rate + i * 2) * m.bob) * H;
      g.globalAlpha = m.a * (0.88 + 0.12 * Math.sin(t * m.rate * 1.7 + i));
      for (let x = -((((t * m.speed * W) % w) + w) % w); x < W; x += w) g.drawImage(tiles[i], x, y, w, m.tall * H);
    });
    flakes(t, true);
    g.globalAlpha = 1;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME - 2) return;
    last = now; draw(now / 1000);
  }
  function run() { cancelAnimationFrame(raf); raf = 0; if (still.matches) draw(0); else raf = requestAnimationFrame(frame); }
  return {
    canvas,
    start() { resize(); addEventListener('resize', resize); still.addEventListener('change', run); run(); },
    stop() { cancelAnimationFrame(raf); removeEventListener('resize', resize); still.removeEventListener('change', run); },
  };
}
