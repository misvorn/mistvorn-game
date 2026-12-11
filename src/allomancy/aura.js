// LG5: el aura del cuerpo potenciado por el peltre. Un contorno rojizo, fino y traslúcido alrededor del cuerpo, que se
// desvanece hacia afuera: las mismas mallas dibujadas otra vez con las caras de atrás empujadas hacia afuera un
// ancho fijo en pantalla (como el contorno de tinta de silhouette.js). Sirve para el monigote (instancias) y para Vin (piel).
//   const aura = createAura(player, () => cuánta);  (0 nada, 1 el Frenesí entero)  cada cuadro: aura.update(dt)
import * as THREE from 'three';

const COLOR = new THREE.Color().setRGB(0.95, 0.3, 0.16, THREE.SRGBColorSpace);
/** [ancho (fracción del alto de pantalla), opacidad]: tres capas finas que se apagan hacia afuera (un borde suave). */
const LAYERS = [[0.0035, 0.34], [0.0065, 0.16], [0.0105, 0.07]];

const material = (width, opacity) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: COLOR }, uWidth: { value: width }, uOpacity: { value: opacity }, uLevel: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: /* glsl */`
    #include <common>
    #include <skinning_pars_vertex>
    uniform float uWidth, uAspect;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      vec3 vn = transformedNormal;
      #ifdef FLIP_SIDED
        vn = -vn;
      #endif
      vec2 dir = length(vn.xy) > 1e-4 ? normalize(vn.xy) : vec2(0.0);
      float k = clamp(6.0 / max(-mvPosition.z, 0.1), 0.45, 1.0);
      // la profundidad se manda 22 cm atrás: así el cuerpo (y la ropa de Vin) tapa la cáscara y queda solo el contorno
      vec4 behind = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.22, 1.0);
      gl_Position.z = behind.z / behind.w * gl_Position.w;
      gl_Position.xy += dir * vec2(2.0 * uWidth * k / uAspect, 2.0 * uWidth * k) * gl_Position.w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uOpacity, uLevel;
    void main() {
      gl_FragColor = vec4(uColor, uOpacity * uLevel);
      #include <colorspace_fragment>
    }`,
  // depthWrite: donde se pisan dos miembros se dibuja una sola capa (si no, la transparencia se suma y mancha)
  side: THREE.BackSide, transparent: true, depthWrite: true,
});

export function createAura(player, want = () => 0) {
  const materials = LAYERS.map(([w, o]) => material(w, o));
  for (const m of materials) m.onBeforeRender = (renderer, scene, camera) => { m.uniforms.uAspect.value = camera.aspect; };
  const copies = [], done = new Set();
  let level = 0, t = 0, dressed = 0;

  /** Una copia por capa de cada malla del cuerpo que todavía no la tenga (Vin y su capa cargan después). */
  function dress() {
    const found = [];
    player.man?.object.traverse((o) => { if (o.isInstancedMesh && !o.material.isShaderMaterial) found.push(o); });
    player.skin?.root?.traverse((o) => { if (o.isSkinnedMesh && !o.userData.aura) found.push(o); });
    for (const body of found) {
      if (done.has(body)) continue;
      done.add(body);
      materials.forEach((m, i) => {
        let copy;
        if (body.isSkinnedMesh) { copy = new THREE.SkinnedMesh(body.geometry, m); copy.bind(body.skeleton, body.bindMatrix); }
        else { copy = new THREE.InstancedMesh(body.geometry, m, body.count); copy.instanceMatrix = body.instanceMatrix; }
        copy.userData.aura = true;
        copy.position.copy(body.position); copy.quaternion.copy(body.quaternion); copy.scale.copy(body.scale);
        copy.frustumCulled = false; copy.renderOrder = 1 + i;
        body.parent.add(copy);
        copies.push({ copy, body });
      });
    }
  }

  return {
    get level() { return level; },
    update(dt) {
      const goal = want();
      if (goal <= 0 && level <= 0) return;
      if (goal > 0 && (dressed -= dt) <= 0) { dressed = 1; dress(); }   // (Vin y su capa cargan después)
      level = goal > level ? Math.min(level + dt * 4, goal) : Math.max(level - dt * 1.5, goal);
      t += dt;
      const pulse = level * (0.86 + 0.14 * Math.sin(t * 6));
      for (const m of materials) m.uniforms.uLevel.value = pulse;
      for (const { copy, body } of copies) {
        copy.visible = level > 0 && body.visible;
        if (copy.isInstancedMesh) copy.count = body.count;
      }
    },
  };
}
