// G8: el retrato de la barra (L16) con el personaje en vivo, como en Godot: una cámara chica mira la cabeza y los
// hombros de frente, con las luces del juego (una luz propia duplicaba los shaders: 51 → 68 programas en perf), y se
// dibuja en un target de SIZE px unas FPS veces por segundo; se lee a un canvas 2D que la barra recorta en su círculo. Lo que está a más de
// FAR m queda transparente (la barra pone su fondo). Sin niebla, y con la sombra que ya está calculada.
//   const portrait = createPortrait({ renderer, scene, player });   cada cuadro: portrait.update(segundos reales)
import * as THREE from 'three';

const SIZE = 128, FPS = 15, FAR = 2.5;

export function createPortrait({ renderer, scene, player }) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType });
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, FAR);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(SIZE, SIZE);
  const pixels = new Uint16Array(SIZE * SIZE * 4), clear = new THREE.Color();
  const head = new THREE.Vector3(), side = new THREE.Vector3(), front = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // de lineal (HDR) a sRGB, con una curva suave para los brillos (el render del juego hace lo suyo en post.js)
  const toByte = (h) => { const v = THREE.DataUtils.fromHalfFloat(h); return 255 * Math.min(1, Math.max(0, v / (1 + v) * 2.1)) ** (1 / 2.2); };
  let wait = 0;

  const api = {
    canvas, ready: false,
    update(dt) {
      if ((wait -= dt) > 0) return;
      wait = 1 / FPS;
      const skin = player.skin, on = skin?.on && skin.ready;
      const bone = (n) => (on ? skin.bone(n) : player.man.joints[{ Head: 'head', LeftArm: 'shoulderL', RightArm: 'shoulderR' }[n]]?.clone());
      const h = bone('Head'), l = bone('LeftArm'), r = bone('RightArm');
      if (!h || !l || !r) return;
      head.copy(h).y -= 0.08;
      side.subVectors(l, r).setY(0).normalize();
      front.crossVectors(side, up).normalize();
      camera.position.copy(head).addScaledVector(front, 1.05).y += 0.06;
      camera.lookAt(head);

      const fog = scene.fog?.density ?? 0, prev = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      if (scene.fog) scene.fog.density = 0;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
      if (scene.fog) scene.fog.density = fog;

      const d = image.data;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const i = ((SIZE - 1 - y) * SIZE + x) * 4, o = (y * SIZE + x) * 4;   // el target viene de abajo para arriba
          d[i] = toByte(pixels[o]); d[i + 1] = toByte(pixels[o + 1]); d[i + 2] = toByte(pixels[o + 2]);
          d[i + 3] = 255 * Math.min(1, THREE.DataUtils.fromHalfFloat(pixels[o + 3]));
        }
      }
      ctx.putImageData(image, 0, 0);
      api.ready = true;
    },
  };
  return api;
}
