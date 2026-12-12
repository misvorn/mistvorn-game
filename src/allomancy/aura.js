// LG5: el aura del cuerpo potenciado por el peltre. Un contorno rojizo, fino y traslúcido alrededor del cuerpo, que se
// desvanece hacia afuera: las mismas mallas dibujadas otra vez con las caras de atrás empujadas hacia afuera un
// ancho fijo en pantalla (como el contorno de tinta de silhouette.js). Sirve para el monigote (instancias) y para Vin (piel).
//   const aura = createAura(player, () => cuánta, scene);  (0 nada, 1 entera)  cada cuadro: aura.update(dt)
//   aura.ghost({ life, opacity, scale }): la silueta naranja del cuerpo, quieta en la pose de ese cuadro (el cuadro de impacto)
import * as THREE from 'three';

const COLOR = new THREE.Color().setRGB(0.95, 0.55, 0.25, THREE.SRGBColorSpace);   // (Gabi, 2026-12-12: el naranja del peltre, metals.js; antes 0.95, 0.3, 0.16, muy cerca del rojo del cinc)
/** [ancho (fracción del alto de pantalla), opacidad]: tres capas finas que se apagan hacia afuera (un borde suave). */
const LAYERS = [[0.004, 0.13], [0.008, 0.08], [0.013, 0.045], [0.019, 0.022]];   // (Gabi, 2026-12-12: menos denso y más difuminado: cuatro capas más anchas y más tenues; antes [[0.0035, 0.24], [0.0065, 0.11], [0.0105, 0.05]])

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

/** La silueta: relleno tenue y borde fuerte, el blanco del peltre en el borde. */
const ghostMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: GHOST }, uOpacity: { value: 1 } },
  vertexShader: /* glsl */`
    varying vec3 vN, vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uOpacity; varying vec3 vN, vV;
    void main() {
      float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      vec3 color = mix(uColor, vec3(1.0, 0.8, 0.55), pow(edge, 3.0) * 0.3);
      gl_FragColor = vec4(color, uOpacity * (0.18 + 0.6 * pow(edge, 1.5)));
      #include <colorspace_fragment>
    }`,
  // (sin prueba de profundidad: en el golpe la silueta cae encima del cuerpo y tiene que verse igual)
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
});
const GHOST = new THREE.Color().setRGB(1, 0.42, 0.1, THREE.SRGBColorSpace);

export function createAura(player, want = () => 0, scene = null) {
  const ghosts = [], v = new THREE.Vector3(), pivot = new THREE.Matrix4(), center = new THREE.Vector3();
  /** El cuerpo que se ve ahora, congelado en una malla suelta: la piel de Vin se hornea, el monigote copia sus palos. */
  function ghost({ life = 0.2, opacity = 0.7, scale = 1 } = {}) {
    if (!scene) return;
    const bodies = [];
    player.skin?.root?.traverseVisible((o) => { if (o.isSkinnedMesh && !o.userData.aura) bodies.push(o); });
    if (!bodies.length) player.man?.object.traverseVisible((o) => { if (o.isInstancedMesh && !o.material.isShaderMaterial && !o.userData.aura) bodies.push(o); });
    center.copy(player.position).setY(player.position.y + 0.9);
    pivot.makeTranslation(center.x, center.y, center.z).multiply(new THREE.Matrix4().makeScale(scale, scale, scale)).multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
    for (const body of bodies) {
      body.updateMatrixWorld();
      let mesh;
      if (body.isSkinnedMesh) {
        const src = body.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { body.getVertexPosition(i, v); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        if (src.index) geo.setIndex(src.index);
        geo.computeVertexNormals();
        mesh = new THREE.Mesh(geo, ghostMaterial());
        mesh.userData.own = geo;
      } else {
        mesh = new THREE.InstancedMesh(body.geometry, ghostMaterial(), body.count);
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(body.instanceMatrix.array.slice(), 16);
      }
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(pivot).multiply(body.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;   // (sin auto-update, three no copia matrix a matrixWorld por su cuenta)
      mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData.aura = true;
      scene.add(mesh);
      ghosts.push({ mesh, t: 0, life, opacity, base: mesh.matrix.clone() });
    }
  }
  function fade(dt) {
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      g.t += dt;
      const k = g.t / g.life;
      if (k >= 1) { g.mesh.removeFromParent(); g.mesh.material.dispose(); g.mesh.userData.own?.dispose(); ghosts.splice(i, 1); continue; }
      g.mesh.material.uniforms.uOpacity.value = g.opacity * (1 - k) ** 1.5;
    }
  }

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
    ghost,
    get ghosts() { return ghosts.length; },
    update(dt) {
      fade(dt);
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
