// La pasada final, como el Environment de Godot (world_kit.gd): tono AgX con contraste 1,1 y el color de FG4 ("mundo
// apagado: el color lo pone la alomancia"), brillo (glow) sobre lo que pasa de 0,9 y una viñeta.
// Lo barato va siempre y no cuesta nada: el tono va dentro de cada material, en el paso final del color
// (CustomToneMapping), y la viñeta es CSS sobre el lienzo. El brillo pide dibujar la escena en una textura y
// sumarle una copia borrosa a 1/4 de resolución: solo en calidad media y alta (quality.set.bloom).
// G4: las ondas de aire de la alomancia (src/allomancy/vfx.js) van en post.air.scene y escriben cuánto se corre la imagen
// (rg, en fracción de pantalla) a media resolución; la composición lee la escena corrida. Solo mientras hay una viva
// (post.air.active): el resto del tiempo esto no cuesta nada.
//   const post = createPost(renderer, quality);  ...  post.render(scene, camera)   (en lugar de renderer.render)
import * as THREE from 'three';
import { flags } from './flags.js';

const THRESHOLD = 0.9, KNEE = 0.3, GLOW = 0.6;
// FG6: los rincones (donde se juntan paredes, piso y cajas) se oscurecen: oclusión ambiental sacada solo de la profundidad, a
// media resolución, y borroneada. Dos versiones para que Gabi elija (?ao=suave|marcada|0): radio en metros y fuerza. Lejos se
// apaga (FADE, m). Solo con la pasada (media y alta; en baja no hay: quality.set.ao).
export const AO = { suave: { RADIUS: 0.7, STRENGTH: 0.7 }, marcada: { RADIUS: 1.3, STRENGTH: 1.5 }, FADE: [35, 60], SAMPLES: 12 };

// Los sombreadores propios (cielo, partículas) suman <tonemapping_fragment> para pasar por acá también.
// FG4: el color por tono (sin LUT ni pasada extra): cuánto queda el color de lo gris y de lo saturado, y el tinte de las
// sombras y de las luces
const GRADE = { DULL: 0.78, VIVID: 1.12, COLD: [0.9, 0.97, 1.12], WARM: [1.07, 1, 0.9] };
const v3 = (c) => `vec3( ${c.map((x) => x.toFixed(3)).join(', ')} )`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  /* glsl */ `#define GRADE_DULL ${GRADE.DULL.toFixed(3)}
#define GRADE_VIVID ${GRADE.VIVID.toFixed(3)}
#define GRADE_COLD ${v3(GRADE.COLD)}
#define GRADE_WARM ${v3(GRADE.WARM)}
vec3 CustomToneMapping( vec3 color ) {
    color = AgXToneMapping( color );
    // FG4: en vez de apagar todo parejo (saturación 0,8), lo gris del mundo se apaga y lo que ya tiene color fuerte (la
    // alomancia) lo conserva: cuanto más saturado, menos se toca
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), hi = max( color.r, max( color.g, color.b ) );
    float sat = ( hi - min( color.r, min( color.g, color.b ) ) ) / max( hi, 1e-4 );
    color = max( mix( vec3( l ), color, mix( GRADE_DULL, GRADE_VIVID, smoothstep( 0.3, 0.75, sat ) ) ), 0.0 );
    // luces cálidas contra sombras frías: de día da el ocre de la ceniza, de noche (casi todo sombra) azul y gris
    color *= mix( GRADE_COLD, GRADE_WARM, smoothstep( 0.04, 0.45, l ) );
    return pow( color / 0.18, vec3( 1.1 ) ) * 0.18;                                                  // contraste 1,1
  }`,
);

//   ?post=0 la apaga entera (para medir cuánto cuesta, tools/cost.mjs)
export function createPost(renderer, quality) {
  const off = flags.get('post') === '0';
  renderer.toneMapping = off ? THREE.NoToneMapping : THREE.CustomToneMapping;
  const vignette = document.createElement('div');
  vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,'
    + 'transparent 55%,rgba(0,0,0,.38) 100%)';
  if (!off) document.body.appendChild(vignette);

  const size = new THREE.Vector2();
  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  sceneTarget.depthTexture = new THREE.DepthTexture(1, 1);   // (FG6: para la oclusión)
  const aoA = new THREE.WebGLRenderTarget(1, 1, half), aoB = new THREE.WebGLRenderTarget(1, 1, half);
  const aoKind = AO[flags.get('ao') ?? 'marcada'] ?? null;   // (Gabi eligió la marcada)
  const a = new THREE.WebGLRenderTarget(1, 1, half), b = new THREE.WebGLRenderTarget(1, 1, half);
  const airTarget = new THREE.WebGLRenderTarget(1, 1, half), air = { scene: new THREE.Scene(), active: false };
  const clear = new THREE.Color();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const pass = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, toneMapped, depthTest: false, depthWrite: false });

  // lo que pasa del umbral (con rodilla suave), de paso achicado a 1/4 (4 lecturas = un promedio de 4×4 con filtro)
  const bright = pass(/* glsl */ `
    uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec3 c = 0.25 * (texture2D(tMap, vUv + uTexel * vec2(-1, -1)).rgb + texture2D(tMap, vUv + uTexel * vec2(1, -1)).rgb
                     + texture2D(tMap, vUv + uTexel * vec2(-1, 1)).rgb + texture2D(tMap, vUv + uTexel * vec2(1, 1)).rgb);
      float l = max(c.r, max(c.g, c.b)), s = clamp(l - ${(THRESHOLD - KNEE).toFixed(2)}, 0.0, ${(2 * KNEE).toFixed(2)});
      s = s * s / ${(4 * KNEE).toFixed(2)};
      gl_FragColor = vec4(c * max(s, l - ${THRESHOLD.toFixed(2)}) / max(l, 1e-4), 1.0);
    }`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
  // desenfoque gaussiano de 9 muestras en 5 lecturas (aprovechando el filtro lineal), en un sentido por vez
  const blur = pass(/* glsl */ `
    uniform sampler2D tMap; uniform vec2 uStep; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb * 0.2270;
      c += (texture2D(tMap, vUv + uStep * 1.3846).rgb + texture2D(tMap, vUv - uStep * 1.3846).rgb) * 0.3162;
      c += (texture2D(tMap, vUv + uStep * 3.2308).rgb + texture2D(tMap, vUv - uStep * 3.2308).rgb) * 0.0703;
      gl_FragColor = vec4(c, 1.0);
    }`, { tMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  // FG6: la oclusión (alchemy AO): por cada píxel, ¿cuánta geometría cercana hay por encima de su cara?
  const occlusion = pass(/* glsl */ `
    uniform sampler2D tDepth; uniform mat4 uProj, uInvProj; uniform float uRadius, uStrength; varying vec2 vUv;
    vec3 at(vec2 uv) { vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).r * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    void main() {
      float d = texture2D(tDepth, vUv).r;
      if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
      vec3 p = at(vUv), n = normalize(cross(dFdx(p), dFdy(p)));
      float r = uRadius * uProj[1][1] * 0.5 / -p.z, sum = 0.0, spin = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
      for (int i = 0; i < ${AO.SAMPLES}; i++) {
        float k = (float(i) + 0.5) / ${AO.SAMPLES.toFixed(1)}, a = spin + float(i) * 2.3999;
        vec3 v = at(vUv + vec2(cos(a), sin(a)) * r * k * vec2(uProj[1][1] / uProj[0][0], 1.0)) - p;
        float vv = dot(v, v);
        sum += max(dot(v, n) - 0.02 * -p.z, 0.0) / (vv + 0.01) * (1.0 - smoothstep(uRadius * uRadius, 4.0 * uRadius * uRadius, vv));
      }
      float ao = max(1.0 - uStrength * 2.0 * sum / ${AO.SAMPLES.toFixed(1)}, 0.0);
      ao = mix(ao, 1.0, smoothstep(${AO.FADE[0].toFixed(1)}, ${AO.FADE[1].toFixed(1)}, -p.z));
      gl_FragColor = vec4(vec3(ao), 1.0);
    }`, { tDepth: { value: sceneTarget.depthTexture }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() },
      uRadius: { value: 1 }, uStrength: { value: 1 } });
  const compose = pass(/* glsl */ `
    uniform sampler2D tScene, tGlow, tAir, tAO; uniform float uGlow, uAir, uAO; varying vec2 vUv;
    void main() {
      vec2 off = texture2D(tAir, vUv).rg * uAir;   // el aire dobla la imagen, con apenas dispersión en los colores
      vec3 c = vec3(texture2D(tScene, vUv + off).r, texture2D(tScene, vUv + off * 1.04).g, texture2D(tScene, vUv + off * 1.08).b);
      c *= mix(1.0, texture2D(tAO, vUv).r, uAO);   // FG6: los rincones
      gl_FragColor = vec4(c + texture2D(tGlow, vUv + off).rgb * uGlow, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { tScene: { value: sceneTarget.texture }, tGlow: { value: a.texture }, tAir: { value: airTarget.texture },
      uGlow: { value: GLOW }, uAir: { value: 0 }, tAO: { value: aoA.texture }, uAO: { value: 0 } }, true);

  const run = (material, target) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quad, flat);
  };

  return {
    air,
    /** (F33) Compila en paralelo los shaders de la escena para el destino donde render() la dibuja (la pantalla o la
     *  textura de la pasada: cambia el programa), así el primer cuadro no los compila de a uno. */
    async compile(scene, camera) {
      renderer.setRenderTarget(!off && (quality.set.bloom || air.active) ? sceneTarget : null);
      await renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
    },
    /** Dibuja la escena con la pasada final que permita la calidad. */
    render(scene, camera) {
      const bloom = !off && quality.set.bloom, waves = !off && air.active;
      if (!bloom && !waves) { renderer.render(scene, camera); return; }
      renderer.getDrawingBufferSize(size);
      const aa = quality.set.aa ?? 0;   // FG5: bordes limpios (MSAA) en la imagen de la pasada
      if (sceneTarget.samples !== aa) { sceneTarget.samples = aa; sceneTarget.dispose(); }
      if (sceneTarget.width !== size.x || sceneTarget.height !== size.y) {
        sceneTarget.setSize(size.x, size.y);
        a.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
        b.setSize(a.width, a.height);
        airTarget.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1));
        aoA.setSize(airTarget.width, airTarget.height); aoB.setSize(airTarget.width, airTarget.height);
      }
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      compose.uniforms.uAir.value = waves ? 1 : 0;
      if (waves) {
        const alpha = renderer.getClearAlpha();
        renderer.getClearColor(clear);
        renderer.setClearColor(0x000000, 0);
        renderer.setRenderTarget(airTarget);
        renderer.render(air.scene, camera);
        renderer.setClearColor(clear, alpha);
      }
      const ao = aoKind && quality.set.ao;
      compose.uniforms.uAO.value = ao ? 1 : 0;
      if (ao) {   // FG6
        const u = occlusion.uniforms;
        u.uProj.value.copy(camera.projectionMatrix); u.uInvProj.value.copy(camera.projectionMatrixInverse);
        u.uRadius.value = aoKind.RADIUS; u.uStrength.value = aoKind.STRENGTH;
        run(occlusion, aoA);
        blur.uniforms.tMap.value = aoA.texture; blur.uniforms.uStep.value.set(1 / aoA.width, 0); run(blur, aoB);
        blur.uniforms.tMap.value = aoB.texture; blur.uniforms.uStep.value.set(0, 1 / aoA.height); run(blur, aoA);
      }
      compose.uniforms.uGlow.value = bloom ? GLOW : 0;
      if (!bloom) { run(compose, null); return; }
      bright.uniforms.tMap.value = sceneTarget.texture;
      bright.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      run(bright, a);
      blur.uniforms.tMap.value = a.texture; blur.uniforms.uStep.value.set(1 / a.width, 0); run(blur, b);
      blur.uniforms.tMap.value = b.texture; blur.uniforms.uStep.value.set(0, 1 / a.height); run(blur, a);
      run(compose, null);
    },
  };
}
