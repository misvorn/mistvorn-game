// FG6 (Gabi, 2026-12-17): la luz del cielo sobre los materiales (IBL). Con los colores del cielo que ya arma el clima
// (arriba, horizonte, suelo) se pinta un cielo chico de 64×32 y PMREMGenerator lo vuelve `scene.environment`: las caras que
// miran arriba toman el cielo, las de abajo el suelo, y los metales lo reflejan. Se rehace solo cuando cambia el clima o la
// hora (weather.apply), no en cada cuadro. El mundo (Lambert, paint.js) no lee ese mapa: a él le llega con una luz de cielo y
// suelo (HemisphereLight) con los mismos colores; el mapa queda para los personajes y los metales (Standard). De noche, un poco azul y al 20 % (Gabi).
//   const light = createSkyLight(renderer, scene);  light.set(top, horizon, ground, day)
import * as THREE from 'three';
import { flags } from '../flags.js';

/** Cuánto pesa el cielo: de día, de relleno (el sol y el ambiente siguen mandando); de noche, apenas (Gabi: 20 %). */
export const SKY_LIGHT = { DAY: 0.45, NIGHT: 0.2, NIGHT_BLUE: [0.28, 0.36, 0.62], NIGHT_TINT: 0.6 };
const W = 64, H = 32;

export function createSkyLight(renderer, scene) {
  const off = flags.get('ibl') === '0';
  const pmrem = new THREE.PMREMGenerator(renderer);
  const data = new Float32Array(W * H * 4);
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  const a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color(), blue = new THREE.Color(...SKY_LIGHT.NIGHT_BLUE);
  let target = null;
  const fill = new THREE.HemisphereLight();   // (la luz del cielo para el mundo)
  if (!off) scene.add(fill);

  return {
    /** Arma el cielo de luz con esos tres colores (lineales, los de weather.js). */
    set(top, horizon, ground, day) {
      if (off) return;
      a.copy(top); b.copy(horizon); c.copy(ground);
      if (!day) for (const k of [a, b, c]) k.lerp(blue.clone().multiplyScalar(Math.max(k.r, k.g, k.b) / 0.62 + 0.02), SKY_LIGHT.NIGHT_TINT);
      const col = new THREE.Color();
      for (let j = 0; j < H; j++) {
        const h = 1 - (j + 0.5) / H * 2;   // (1 arriba, -1 abajo)
        if (h >= 0) col.copy(b).lerp(a, Math.pow(h, 0.6)); else col.copy(b).lerp(c, Math.min(-h * 3, 1));
        for (let i = 0; i < W; i++) data.set([col.r, col.g, col.b, 1], (j * W + i) * 4);
      }
      tex.needsUpdate = true;
      target?.dispose();
      target = pmrem.fromEquirectangular(tex);
      scene.environment = target.texture;
      scene.environmentIntensity = day ? SKY_LIGHT.DAY : SKY_LIGHT.NIGHT;
      fill.color.copy(b).lerp(a, 0.5); fill.groundColor.copy(c);
      const peak = Math.max(fill.color.r, fill.color.g, fill.color.b, 1e-3);
      fill.color.multiplyScalar(1 / peak); fill.groundColor.multiplyScalar(1 / peak);   // (el color del cielo; cuánto, lo dice la intensidad)
      fill.intensity = day ? SKY_LIGHT.DAY : SKY_LIGHT.NIGHT;
    },
  };
}
