// Que el monigote se lea contra cualquier suelo, de día y de noche, sin tocar stickman.js:
//   - Contorno de tinta (#08090F): una segunda pasada con las mismas matrices (comparte el `instanceMatrix` de los
//     palos y las bolitas) y las caras de atrás empujadas hacia afuera un ancho fijo en pantalla (fracción del alto,
//     achicada con la distancia para que de lejos no sea una mancha). La niebla lo borra igual que al cuerpo.
//   - Cuerpo: hueso/ceniza un poco más claro que el beige de antes, más un poco de luz propia y un borde (fresnel) cálido,
//     para que de noche no se hunda en el suelo oscuro. El azul no se usa: es de la alomancia.
//   const sil = createSilhouette(man);   (agrega los contornos a man.object; `sil.dispose()` los saca)
import * as THREE from 'three';

const INK = new THREE.Color('#08090F');
const BODY = new THREE.Color('#ece3d2');
const RIM = new THREE.Color('#ffe9c8');
/** Ancho del contorno como fracción del alto de la pantalla (0,0032 = unos 2,3 px a 720p). */
const WIDTH = 0.0032;

const outlineMaterial = () => new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uInk: { value: INK }, uWidth: { value: WIDTH }, uAspect: { value: 1 },
  }]),
  vertexShader: /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    uniform float uWidth, uAspect;
    void main() {
      mat4 im = instanceMatrix;
      // normal del objeto bajo una escala despareja: R * S^-1 = mat3(im) * (n / s²)
      vec3 s2 = vec3(dot(im[0].xyz, im[0].xyz), dot(im[1].xyz, im[1].xyz), dot(im[2].xyz, im[2].xyz));
      vec3 vn = normalize(normalMatrix * (mat3(im) * (normal / max(s2, vec3(1e-8)))));
      vec4 mvPosition = modelViewMatrix * im * vec4(position, 1.0);
      vec4 clip = projectionMatrix * mvPosition;
      float k = clamp(6.0 / max(-mvPosition.z, 0.1), 0.45, 1.0);   // de lejos, más fino
      vec2 dir = length(vn.xy) > 1e-4 ? normalize(vn.xy) : vec2(0.0);
      clip.xy += dir * vec2(2.0 * uWidth * k / uAspect, 2.0 * uWidth * k) * clip.w;
      gl_Position = clip;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uInk;
    void main() {
      gl_FragColor = vec4(uInk, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
  side: THREE.BackSide, fog: true,
});

export function createSilhouette(man) {
  const meshes = man.object.children.filter((c) => c.isInstancedMesh);
  const body = meshes[0].material;
  body.color.copy(BODY);
  const prev = body.onBeforeCompile;
  body.onBeforeCompile = (shader, renderer) => {
    prev?.call(body, shader, renderer);
    shader.uniforms.uRim = { value: RIM };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float rimK = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += uRim * (0.05 + 0.4 * rimK);`);
  };
  body.customProgramCacheKey = () => 'monigote-borde';
  body.needsUpdate = true;

  const material = outlineMaterial();
  material.onBeforeRender = (renderer, scene, camera) => { material.uniforms.uAspect.value = camera.aspect; };
  const outlines = meshes.map((m) => {
    const o = new THREE.InstancedMesh(m.geometry, material, m.count);
    o.instanceMatrix = m.instanceMatrix;   // (las mismas matrices: stickman.draw() las actualiza)
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = false;
    man.object.add(o);
    return o;
  });
  return {
    dispose() { for (const o of outlines) man.object.remove(o); material.dispose(); },
  };
}
