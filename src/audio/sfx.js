// F12: sonidos con WebAudio. sfx.play('coin_throw', pos) suena una variante al azar con el tono un poco cambiado, en 3D
// si hay posición (relativa a la cámara, que sfx.update(camera) pasa cada cuadro) o en 2D si no. El contexto nace en el
// primer gesto del usuario (los navegadores no dejan antes) y ahí se bajan los archivos de public/audio/.
// Bancos y volúmenes (dB, variación de tono) como en scripts/core/sfx.gd de la rama godot.
import * as THREE from 'three';

const files = (pattern, n) => Array.from({ length: n }, (_, i) => pattern.replace('%d', i));
export const BANKS = {
  coin_throw: [['handleCoins.ogg', 'handleCoins2.ogg'], -9, 0.1],
  coin_stone: [files('impactGeneric_light_00%d.ogg', 5), -14, 0.2],   // una moneda contra pared o piso
  coin_hit: [files('impactPunch_medium_00%d.ogg', 5), -5, 0.1],       // una moneda contra un cuerpo
  steel_push: [files('steel_push_%d.wav', 3), -5, 0.06],
  iron_pull: [files('iron_pull_%d.wav', 3), -5, 0.06],
};

const KEY = 'volumenSfx';
/** Volumen de efectos: 0 a 1 (Escape → Opciones). */
export const sfxSettings = {
  get volume() { const v = Number(localStorage.getItem(KEY) ?? 1); return Number.isFinite(v) ? v : 1; },
  set volume(v) { localStorage.setItem(KEY, String(v)); },
};

let ctx = null, master = null;
const buffers = {};   // nombre -> [AudioBuffer]
const v = new THREE.Vector3(), fwd = new THREE.Vector3();

async function load() {
  const base = `${import.meta.env.BASE_URL}audio/`;
  for (const [name, [list]] of Object.entries(BANKS)) {
    buffers[name] = (await Promise.all(list.map((f) => fetch(base + f).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)))).filter(Boolean);
  }
}

export const sfx = {
  /** Espera el primer gesto para crear el contexto y bajar los sonidos. */
  attach(target = window) {
    const start = () => {
      if (ctx) { ctx.resume(); return; }
      ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination); load();
      for (const e of ['pointerdown', 'keydown']) target.removeEventListener(e, start);
    };
    for (const e of ['pointerdown', 'keydown']) target.addEventListener(e, start);
  },
  /** El oyente va con la cámara. */
  update(camera) {
    if (!ctx) return;
    const l = ctx.listener;
    camera.getWorldPosition(v); camera.getWorldDirection(fwd);
    l.positionX.value = v.x; l.positionY.value = v.y; l.positionZ.value = v.z;
    l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
    l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  },
  play(name, pos = null, db = 0) {
    const list = buffers[name], bank = BANKS[name];
    const vol = sfxSettings.volume;
    if (!ctx || ctx.state !== 'running' || !list?.length || vol <= 0) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * bank[2];
    gain.gain.value = vol * 10 ** ((bank[1] + db) / 20);
    src.connect(gain);
    if (pos) {
      const p = new PannerNode(ctx, { positionX: pos.x, positionY: pos.y, positionZ: pos.z, refDistance: 6, maxDistance: 70, rolloffFactor: 1 });
      gain.connect(p); p.connect(master);
    } else gain.connect(master);
    src.start();
  },
};
