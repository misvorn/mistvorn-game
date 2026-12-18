// Hora, clima y niebla, como scripts/world/weather.gd: ponen los colores del cielo, el sol (o la luna), la luz de
// ambiente, la niebla de distancia, la ceniza o la lluvia que cae, la ceniza posada y la bruma negra.
//   ?hora=dia|noche  ?clima=despejado|lluvia|ceniza  ?niebla=ninguna|poca|mucha  ?bruma=0|1..5 (de noche, cuánta)
//   Y cambia el clima y U la niebla (en Godot eran Ctrl+F4/F5; acá Ctrl+F5 recarga la página); la hora, en el panel de
//   Esc (la T quedó para beber un frasco, L20).
// La niebla y la bruma las dibuja el material pintado (paint.js); lo demás usa la niebla común de three.
import * as THREE from 'three';
import { flags } from '../flags.js';
import { paint } from '../paint.js';
import { createNightMist, MIST_LEVELS } from './night-mist.js';
import { createSkyLight } from './sky-light.js';
import { createSunRays } from './sun-rays.js';

const WEATHERS = ['despejado', 'lluvia', 'ceniza'], FOGS = ['ninguna', 'poca', 'mucha'];
const DRAW_FAR = 250;
const srgb = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);   // (FG4: colores de pantalla, como un selector de color)

/** A qué distancia (m) se ve a una persona a simple vista (Art.sight_range). */
export function sightRange({ day, weather, fog }) {
  return (day ? 38 : 16) * { ninguna: 2.2, poca: 1.6, mucha: 0.65 }[fog] * ({ lluvia: 0.75, ceniza: 0.7 }[weather] ?? 1);
}

/** FG3 (Gabi): el nivel de la bruma de noche, de 1 (leve) a 5, sube con el clima: despejado 1, ceniza 2, lluvia 3; con mucha
 *  niebla, dos más. 0 sin niebla. `?bruma=1..5` lo fija. */
export function mistLevel({ weather, fog }) {
  const fixed = Number(flags.get('bruma'));
  if (fixed >= 1 && fixed <= 5) return Math.round(fixed);
  return fog === 'ninguna' ? 0 : { despejado: 1, ceniza: 2, lluvia: 3 }[weather] + (fog === 'mucha' ? 2 : 0);
}

/** FG3 (Gabi): la ceniza cae siempre, en cinco niveles, cada uno con un 50 % más de copos (y más grandes y revueltos): despejado o lluvia
 *  1 (2 con mucha niebla); clima de ceniza 3 sin niebla, 4 con poca y 5 con mucha. `?ceniza=1..5` lo fija. */
export const ASH_LEVELS = [0, 1800, 2700, 4050, 6075, 9113];
export function ashLevel({ weather, fog }) {
  const fixed = Number(flags.get('ceniza'));
  if (fixed >= 1 && fixed <= 5) return Math.round(fixed);
  return weather === 'ceniza' ? { ninguna: 3, poca: 4, mucha: 5 }[fog] : fog === 'mucha' ? 2 : 1;
}

export function createWeather({ scene, sun, ambient, sky, renderer }) {
  const state = {
    day: flags.get('hora') !== 'noche',
    weather: WEATHERS.includes(flags.get('clima')) ? flags.get('clima') : 'despejado',
    fog: FOGS.includes(flags.get('niebla')) ? flags.get('niebla') : 'poca',
    mist: flags.get('bruma') !== '0',
  };
  scene.fog = new THREE.FogExp2(0, 0);
  // FG3 (Gabi): una sola ceniza, siempre, en cinco niveles; el 1 es la leve de siempre (L67)
  const ash = createFall({ count: ASH_LEVELS[5], box: [48, 20, 48], speed: [0.6, -0.65, 0.2], size: 0.11, maxPx: 4, color: srgb(0.496, 0.485, 0.473), alpha: 0.55, flutter: 1 });
  const rain = createFall({ count: 5000, box: [56, 28, 56], speed: [0.8, -25, 0.4], size: 0.7, maxPx: 48, color: srgb(0.865, 0.891, 0.945), alpha: 0.32, streak: 1 });
  scene.add(ash.points, rain.points);
  const skyLight = createSkyLight(renderer, scene);   // FG6: la luz del cielo sobre los materiales
  const clouds = createNightMist(scene);
  const rays = createSunRays(scene);   // FG7: rayos de sol de vez en cuando   // FG3: la bruma de noche
  const sunDir = new THREE.Vector3();
  let cloudy = 0;   // cuánta nube de bruma (solo de noche)
  const base = {};   // la niebla, la bruma y la exposición sin estaño

  function apply() {
    const { day } = state, rainy = state.weather === 'lluvia', ashy = state.weather === 'ceniza';
    const noFog = state.fog === 'ninguna', fogMult = noFog ? 0 : state.fog === 'poca' ? 0.45 : 1.5;
    const u = sky.uniforms;
    // [arriba, horizonte, suelo, nubes, borde de las nubes, cobertura, estrellas, disco, tamaño del disco]
    const s = day
      ? [srgb(0.206, 0.133, 0.118), srgb(0.485, 0.26, 0.168), srgb(0.19, 0.143, 0.128), srgb(0.176, 0.128, 0.118), srgb(0.485, 0.272, 0.183), 0.74, 0, srgb(0.906, 0.293, 0.128), 0.06]   // (FG3, Gabi: un atardecer rojo que no termina)
      : [srgb(0.07, 0.086, 0.128), srgb(0.196, 0.206, 0.237), srgb(0.086, 0.086, 0.112), srgb(0.123, 0.128, 0.152), srgb(0.396, 0.424, 0.496), 0.62, 0.55, srgb(0.916, 0.945, 1), 0.012];
    // (F34: the haze is darker than the sky over it; lighter, the far city looked like cut-out paper and every glow was lost in it)
    let fogLight = day ? srgb(0.323, 0.203, 0.152) : srgb(0.152, 0.164, 0.193), sunEnergy = day ? 2 : 0.16, ambientEnergy = day ? 0.6 : 0.42;   // (FG3, Gabi: la noche, bien oscura y siniestra)
    const al = ashLevel(state), thick = (al - 1) / 4;   // (cuánto tapa la ceniza el sol: 0 en el nivel 1, 1 en el 5)
    const lit = day ? 0.22 : 0.1;   // (FG3: de noche, la lluvia y la ceniza tiñen sin aclarar; con los grises del día el piso quedaba pálido)
    if (rainy) {
      s[0].lerp(srgb(0.381, 0.396, 0.424).multiplyScalar(lit), 0.6);
      s[1].lerp(srgb(0.537, 0.556, 0.584).multiplyScalar(lit), 0.6);
      s[3].lerp(srgb(0.313, 0.323, 0.349).multiplyScalar(day ? 0.4 : 0.2), 0.7);
      s[5] = 0.95; s[6] = 0;
      ambientEnergy *= 0.75; sunEnergy *= 0.45;
      fogLight.lerp(srgb(0.701, 0.735, 0.786).multiplyScalar(day ? 0.14 : 0.05), 0.6);
    } else if (ashy) {
      s[0].lerp(srgb(0.485, 0.449, 0.424).multiplyScalar(lit), 0.5);
      s[1].lerp(srgb(0.65, 0.601, 0.566).multiplyScalar(lit), 0.5);
      s[3].lerp(srgb(0.506, 0.473, 0.449).multiplyScalar(lit), day ? 0.5 : 0.25);
      s[5] = 0.85; s[6] = 0.1;
      if (!day) sunEnergy *= 0.7;
      fogLight.lerp(srgb(0.735, 0.701, 0.665).multiplyScalar(day ? 0.15 : 0.05), 0.6);
    }
    if (day) { s[5] = Math.max(s[5], 0.74 + 0.22 * thick); sunEnergy *= 1 - 0.5 * thick; }   // (con más ceniza, el cielo se cierra)
    ['uTop', 'uHorizon', 'uGround', 'uCloud', 'uCloudLight'].forEach((k, i) => u[k].value.copy(s[i]));
    u.uCover.value = s[5]; u.uStars.value = s[6]; u.uDisc.value.copy(s[7]); u.uDiscSize.value = s[8];
    u.uDiscEnergy.value = day ? 1.1 * (1 - 0.8 * thick) : 5;
    u.uHaze.value = Math.min((noFog ? 0.05 : state.fog === 'poca' ? 0.35 : 0.7) + (rainy || ashy ? 0.15 : 0), 1);

    // el sol (o la luna): rotación de Godot (grados, YXZ); la luz va hacia -z de esa rotación
    const [pitch, yaw] = day ? [-20, -40] : [-26, 30];
    sunDir.set(0, 0, 1).applyEuler(new THREE.Euler(THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(yaw), 0, 'YXZ'));
    u.uSunDir.value.copy(sunDir);
    sun.color.copy(day ? srgb(1, 0.748, 0.517) : srgb(0.809, 0.854, 0.964));   // (ocre; la sombra, fría: la da el ambiente)
    sun.intensity = sunEnergy * 1.5;
    renderer.toneMappingExposure = day ? 1.1 : 1;
    ambient.color.copy(day ? srgb(0.68, 0.687, 0.735) : srgb(0.809, 0.722, 0.68)).lerp(s[1], day ? 0.2 : 0.4);
    ambient.groundColor.copy(ambient.color).multiplyScalar(0.45);
    ambient.intensity = ambientEnergy * 1.4;
    skyLight.set(s[0], s[1], s[2], day);   // FG6

    // la niebla de distancia: lo que se ve termina donde termina sightRange; nunca menos de lo que tapa DRAW_FAR
    scene.fog.color.copy(fogLight);
    paint.fogColor.value.copy(fogLight);
    u.uFog.value.copy(noFog ? s[1] : fogLight);
    scene.fog.density = noFog ? 0 : Math.max((day ? 0.4 : 0.6) / sightRange(state), 3.9 / DRAW_FAR);   // (FG3: de noche el velo parejo es más ralo, la bruma son las nubes; sightRange no cambia)
    // la bruma: solo de noche (FG3)
    paint.mist.value = state.mist && !day ? 0.03 * (noFog ? 1 : fogMult) * (rainy || ashy ? 1.25 : 1) : 0;
    paint.mistColor.value.copy(srgb(0.176, 0.186, 0.215));   // (FG3: lo lejano se pierde en la oscuridad; el gris lo ponen las nubes)
    cloudy = state.mist && !day ? (mistLevel(state) ? 0.95 : 0.45) : 0;
    clouds.count = MIST_LEVELS[mistLevel(state)];
    paint.rim.value.copy(day ? srgb(1, 0.865, 0.735) : srgb(0.767, 0.843, 1)).multiplyScalar((day ? 0.26 : 0.3) * (rainy || ashy ? 0.7 : 1));
    ash.want = ASH_LEVELS[al];
    ash.color.copy(srgb(0.496, 0.485, 0.473)).multiplyScalar(day ? 0.42 : 0.4);   // (gris: más clara parecía nieve)
    paint.ash.value = [0, 0, 0.35, 0.7, 1, 1][al];   // (la posada)
    paint.foeRim.value.setRGB(0.5, 0.6, 0.8).multiplyScalar(day ? 0 : 0.42);
    paint.halo.value = day ? 0 : state.mist ? 1 : 0.5;
    Object.assign(base, { fog: scene.fog.density, mist: paint.mist.value, exposure: renderer.toneMappingExposure });
    rain.points.visible = rainy;
  }

  const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyY') state.weather = cycle(WEATHERS, state.weather);
    else if (e.code === 'KeyU') state.fog = cycle(FOGS, state.fog);
    else return;
    apply();
  });
  sky.uniforms.uCloudsOn.value = flags.get('nubes') === '0' ? 0 : 1;   // ?nubes=0: sin nubes (para medir cuánto cuestan, tools/cost.mjs)
  apply();

  return {
    state,
    apply,
    heightAt: null,   // FG3: el suelo, para que las nubes lo sigan (main.js)
    player: null,   // FG7: dónde está Vin (su posición), para que la bruma se abra a su alrededor (main.js)
    sense: 0,   // W20: cuánto estaño (0 apagado, 1 quemando, 2 avivando)
    /** Cada cuadro: el cielo, la sombra del sol y lo que cae siguen a la cámara (`screen`: alto del lienzo en px). */
    update(time, camera, screen) {
      const c = camera.position;
      // estaño (tin_senses.gd): aparta niebla y bruma (nunca más allá de DRAW_FAR) y aclara
      const curve = (burn, flare) => (this.sense <= 1 ? THREE.MathUtils.lerp(1, burn, this.sense) : THREE.MathUtils.lerp(burn, flare, this.sense - 1));
      scene.fog.density = Math.max(base.fog * curve(0.35, 0.08), Math.min(base.fog, 3.9 / DRAW_FAR));
      paint.mist.value = base.mist * curve(0.35, 0.08);
      clouds.level = cloudy * curve(0.4, 0.12);
      clouds.update(time, c, this.heightAt, this.player);
      rays.update(time, c, sunDir, state.day && state.weather !== 'lluvia', this.heightAt);
      renderer.toneMappingExposure = base.exposure * (state.day ? curve(1.15, 1.3) : curve(1.5, 2.2));   // (de día, menos: se lavaba)
      sky.mesh.position.copy(c);
      paint.time.value = time;
      // la sombra cubre ±40 m alrededor de la cámara; corrida de a 4 m para que no titile al moverse
      sun.target.position.set(Math.round(c.x / 4) * 4, 0, Math.round(c.z / 4) * 4);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 100);   // (FG3: estaba en -100, abajo del piso: el suelo no recibía sol ni había sombras)
      sun.target.updateMatrixWorld();
      ash.update(time, c, screen);
      rain.update(time, c, screen);
    },
  };
}

/**
 * Lo que cae (ceniza o lluvia): `count` puntos en una caja alrededor de la cámara, que caen a `speed` m/s y dan la
 * vuelta al salir de la caja. Todo en el sombreador: una sola llamada de dibujo, nada por cuadro en la CPU.
 */
function createFall({ count, box, speed, size, maxPx, color, alpha, flutter = 0, streak = 0 }) {
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const uniforms = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) },
    uSpeed: { value: new THREE.Vector3(...speed) }, uSize: { value: size }, uScreen: { value: 1080 }, uMaxPx: { value: maxPx }, uColor: { value: color }, uAlpha: { value: alpha }, uCount: { value: 1e6 }, uWild: { value: 0 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime, uSize, uScreen, uMaxPx, uCount, uWild; uniform vec3 uCam, uBox, uSpeed;
      varying float vFade; varying float vTurn;
      void main() {
        vec3 p = position * uBox + uSpeed * uTime * (0.7 + 0.6 * position.y);
        ${flutter ? `p.xz += sin(uTime * 1.3 + position.zx * 40.0) * (0.6 + 0.5 * uWild);
        // ráfagas que la arremolinan, más en los niveles altos
        p += uWild * vec3(sin(uTime * 0.5 + position.y * 9.0), 0.5 * sin(uTime * 0.9 + position.x * 12.0), cos(uTime * 0.43 + position.y * 8.0 + position.x * 3.0)) * 2.2;` : ''}
        p = mod(p - uCam, uBox) - 0.5 * uBox + uCam;   // la caja centrada en la cámara
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float big = ${flutter ? '(0.6 + 1.1 * fract(position.x * 91.7) * fract(position.z * 57.3)) * (1.0 + 1.5 * uWild)' : '1.0'};
        vTurn = position.y * 40.0 + uTime * (1.0 + position.x * 2.0);
        gl_PointSize = min(big * uSize * projectionMatrix[1][1] * 0.5 * uScreen / -mv.z, uMaxPx * (1.0 + 2.2 * uWild));   // uSize metros, en píxeles
        vFade = (1.0 - smoothstep(0.3, 0.5, length((p - uCam) / uBox))) * smoothstep(0.5, 2.0, -mv.z);   // ni pegado a la cámara
        vFade *= clamp((uCount - float(gl_VertexID)) / 200.0, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uAlpha;
      varying float vFade; varying float vTurn;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        ${flutter ? 'q = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * q; q.y *= 1.0 + 0.7 * abs(sin(vTurn * 0.7));   // (copo que gira)' : ''}
        float a = ${streak ? '1.0 - smoothstep(0.02, 0.06, abs(q.x))' : '1.0 - smoothstep(0.2, 0.5, length(q))'};
        if (a * vFade < 0.01) discard;
        gl_FragColor = vec4(uColor, a * vFade * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  let last = 0, shown = -1;
  return {
    points, color, want: null,
    /** `want` (la ceniza): cuántos copos tiene que haber; llega de a poco. */
    update(time, cam, screen) {
      if (this.want != null) {
        const dt = Math.min(Math.max(time - last, 0), 0.1); last = time;
        shown = shown < 0 ? this.want : shown + (this.want - shown) * Math.min(dt * 0.5, 1);
        uniforms.uCount.value = shown + 100;
        g.setDrawRange(0, Math.min(Math.ceil(shown + 100), count));
        uniforms.uWild.value = THREE.MathUtils.clamp((Math.log(shown / ASH_LEVELS[1]) / Math.log(ASH_LEVELS[5] / ASH_LEVELS[1])), 0, 1);
        uniforms.uAlpha.value = alpha + (0.92 - alpha) * uniforms.uWild.value;
      }
      uniforms.uTime.value = time; uniforms.uCam.value.copy(cam); uniforms.uScreen.value = screen; },
  };
}
