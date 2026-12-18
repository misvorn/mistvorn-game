// Sombra de contacto: un disco suave de tinta bajo el cuerpo y uno bajo cada pie, con una sola llamada de dibujo. Se
// recalcula cada cuadro desde el piso (ctl.groundAt), así que no depende del mapa de sombras del sol: en `?q=low` ese mapa
// se rehace cada 3 cuadros y la sombra del salto va atrasada; esta no. Al subir se achica y se desvanece, así que también
// sirve para medir a ojo la altura de un salto. Va apenas sobre el piso (con polygonOffset), inclinada con la pendiente.
//   const cs = createContactShadow({ scene, man, ctl });   cada cuadro: cs.update(dt)
import * as THREE from 'three';
import { paint } from '../paint.js';

const INK = new THREE.Color('#08090F');
const BODY_R = 0.5, FOOT_R = 0.2;
const FADE_H = 2.2;   // a esta altura sobre el piso, la sombra del cuerpo ya no se ve
const ON_GROUND = 0.6, GROUND_R = 0.6, GROUND_A = 0.5;   // (FG6: parada, el disco del cuerpo al 60 % del tamaño y a la mitad; a 0,6 m del piso ya es el de siempre)

export function createContactShadow({ scene, man, ctl }) {
  const geometry = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(3), 1);
  geometry.setAttribute('aAlpha', alpha);
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uInk: { value: INK } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute float aAlpha;
      varying float vA; varying vec2 vP;
      void main() {
        vA = aAlpha; vP = position.xz;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uInk; varying float vA; varying vec2 vP;
      void main() {
        float d = length(vP);
        float soft = 1.0 - smoothstep(0.15, 1.0, d);
        gl_FragColor = vec4(uInk, vA * soft * soft);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, 3);   // 0: cuerpo; 1 y 2: pies
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const put = (i, x, y, z, r, a, normal = UP) => {
    q.setFromUnitVectors(UP, normal);
    m4.compose(p.set(x, y + 0.012, z), q, s.setScalar(r));
    mesh.setMatrixAt(i, m4);
    alpha.setX(i, a * (1 - paint.veil.value));   // (F34: vanished, hardly a shadow)
  };
  const smooth = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };

  return {
    update() {
      const { x, y, z } = ctl.position;
      const g = ctl.groundAt(x, z), up = Math.max(y - g, 0);
      // la pendiente bajo el cuerpo: dos diferencias finitas
      const e = 0.35;
      n.set(ctl.groundAt(x - e, z) - ctl.groundAt(x + e, z), 2 * e, ctl.groundAt(x, z - e) - ctl.groundAt(x, z + e)).normalize();
      const fade = 1 - smooth(up / FADE_H);
      const swim = ctl.swimming || ctl.hanging;   // (en el agua o colgado no hay piso donde apoyar la sombra)
      // FG6 (Gabi): en el piso, más chica y más clara (los rincones de post.js ya oscurecen el contacto; era un círculo); en el aire, como antes
      const air = smooth(up / ON_GROUND);
      put(0, x, g, z, BODY_R * (1 - 0.35 * smooth(up / FADE_H)) * (ctl.crouched ? 0.9 : 1) * (GROUND_R + (1 - GROUND_R) * air), swim ? 0 : 0.75 * fade * (GROUND_A + (1 - GROUND_A) * air), n);
      ['ankleL', 'ankleR'].forEach((name, i) => {
        const a = man.joints[name], fg = ctl.groundAt(a.x, a.z), h = Math.max(a.y - fg, 0);
        put(1 + i, a.x, fg, a.z, FOOT_R, swim ? 0 : 0.7 * (1 - smooth(h / 0.5)) * fade);
      });
      mesh.instanceMatrix.needsUpdate = true;
      alpha.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}
