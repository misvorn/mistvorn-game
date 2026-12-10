// F35: the kit the levels are built with. Everything painted goes into one mesh (one draw call and one collider), the iron
// into another, the houses into another. The floor is flat (y = 0); a level is built along -z, the way the player faces.
//   const s = createStage({ scene, registry, physics });
//   s.pave(x0, z0, x1, z1, MAT.COBBLE);  s.block(w, h, d, MAT.STONE, x, z, { y, ry, rx, color });  s.house(x, z, yaw, seed, {...})
//   s.ring / plate / ingot / lamps / gantry: iron anchors;  s.crate(x, z, side, kg): loose crates (physics);  s.banner(x, z, skill_id)
//   s.build() → { meshes, solids, pieces, resetCrates() }
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPaint, MAT } from '../paint.js';
import { createHouse, createHouseMaterial, randomHouse } from '../world/house.js';
import { createMetalProps, createSwingCourse } from '../world/metal-props.js';
import { createKit } from '../world/prop-kit.js';
import { createBodyDraw } from '../physics/draw.js';
import { find } from '../progression/skill-tree.js';
import { METALS } from '../allomancy/metals.js';
import { pen, skillIcon, lightened } from '../ui/glyphs.js';

export { MAT };
const flat = () => 0, SINK = 0.4;

export function createStage({ scene, registry, physics }) {
  const painted = [], ground = [], ironSolid = [], ironLoose = [], houses = [], extra = [], crates = [], solids = [], m4 = new THREE.Matrix4();
  const iron = new THREE.MeshStandardMaterial({ color: 0x3d3a36, metalness: 0.65, roughness: 0.5 });
  const tint = (g, mat, color) => {
    const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.deleteAttribute('uv');
    g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const place = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  const kit = createKit(flat);

  const s = {
    kit, scene, registry,
    /** The floor of a piece of the level, seen from above (the far ground of the scene is a little lower). */
    pave(x0, z0, x1, z1, mat = MAT.COBBLE, color = 0xffffff) {
      ground.push(tint(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.001 * ground.length, (z0 + z1) / 2).toNonIndexed(), mat, color));
    },
    /** A painted box with its base `y` m above the floor (or sunk a little into it). */
    block(w, h, d, mat, x, z, { y = 0, ry = 0, rx = 0, rz = 0, color = 0xffffff } = {}) {
      const sink = y > 0 ? 0 : SINK;
      painted.push(place(tint(new THREE.BoxGeometry(w, h + sink, d).toNonIndexed(), mat, color), x, y + (h - sink) / 2, z, rx, ry, rz));
    },
    /** Stairs from the floor up to `h`: they climb towards `dir` ([0, -1]: north). (x, z): the foot of the first step. */
    stairs(w, h, x, z, [dx, dz] = [0, -1], mat = MAT.STONE) {
      const n = Math.ceil(h / 0.25), run = 0.4;
      for (let i = 0; i < n; i++) s.block(dx ? run : w, h * (i + 1) / n, dx ? w : run, mat, x + dx * run * (i + 0.5), z + dz * run * (i + 0.5));
      return n * run;
    },
    /** A wall with crenels, along x (or z with `alongZ`). */
    rampart(len, h, x, z, alongZ = false, mat = MAT.STONE) {
      s.block(alongZ ? 0.9 : len, h, alongZ ? len : 0.9, mat, x, z);
      for (let k = -len / 2 + 0.6; k < len / 2; k += 1.8) s.block(0.9, 0.7, 0.9, mat, x + (alongZ ? 0 : k), z + (alongZ ? k : 0), { y: h });
    },
    /** A log palisade: pointed stakes side by side. */
    palisade(len, x, z, alongZ = false, h = 3.4) {
      s.block(alongZ ? 0.3 : len, h - 0.5, alongZ ? len : 0.3, MAT.WOOD, x, z, { color: 0x9a7a58 });
      for (let k = -len / 2 + 0.2; k < len / 2; k += 0.42) kit.cyl(0.2, 0.17, h - 0.15 + (Math.sin(k * 7) * 0.12), '#4b3826', x + (alongZ ? 0 : k), z + (alongZ ? k : 0), 0, 7);
    },
    house(x, z, yaw, seed, over = {}) {
      houses.push(createHouse(randomHouse(seed, over)).rotateY(yaw).translate(x, 0, z));
    },
    /** A row of houses along z, at `x`, looking at the street (`face`: 1 looks to +x, -1 to -x). */
    row(x, zFrom, zTo, face, seed = 1, over = {}) {
      for (let z = zFrom, i = 0; z > zTo; i++) {
        const h = randomHouse(seed + i, { floors: 2 + ((seed + i) % 3 === 0 ? 1 : 0), width: 7 + ((seed * 3 + i * 5) % 4) * 0.6, depth: 7, ...over });
        houses.push(createHouse(h).rotateY(face * Math.PI / 2).translate(x, 0, z - h.width / 2));
        z -= h.width + 0.1;
      }
    },
    anchor: (x, y, z, label = 'ancla') => registry.addFixed(new THREE.Vector3(x, y, z), label, 'iron'),
    metal(g, x, y, z, { rx = 0, ry = 0, rz = 0, solid = false } = {}) {
      g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
      (solid ? ironSolid : ironLoose).push(place(g, x, y, z, rx, ry, rz));
    },
    /** A ring hanging from an iron post. */
    ring(x, y, z, side = 1) {
      s.metal(new THREE.CylinderGeometry(0.1, 0.15, y + 0.7, 8), x + side * 1.1, (y + 0.7) / 2, z, { solid: true });
      s.metal(new THREE.BoxGeometry(1.2, 0.1, 0.1), x + side * 0.55, y + 0.6, z);
      s.metal(new THREE.TorusGeometry(0.32, 0.07, 8, 18), x, y, z);
      s.anchor(x, y, z, 'anilla');
    },
    /** An iron plate on a wall; `ry` turns it to face the player. */
    plate(x, y, z, ry = 0) {
      s.metal(new THREE.BoxGeometry(0.8, 0.8, 0.1), x, y, z, { ry });
      for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) s.metal(new THREE.SphereGeometry(0.06, 6, 4), x + a * Math.cos(ry), y + b, z - a * Math.sin(ry) + 0.05);
      s.anchor(x, y, z, 'placa');
    },
    /** An ingot on the floor: what she pushes against to go up. */
    ingot(x, z, y = 0) {
      s.metal(new THREE.CylinderGeometry(0.75, 0.85, 0.12, 8), x, y + 0.05, z);
      s.metal(new THREE.BoxGeometry(0.9, 0.22, 0.45), x, y + 0.2, z, { ry: 0.4 });
      s.anchor(x, y + 0.2, z, 'lingote');
    },
    lamps: (spots) => extra.push(...createMetalProps(scene, flat, registry, spots)),
    gantry: (spots, high) => extra.push(...createSwingCourse(scene, flat, registry, spots, high)),
    /** A loose crate with iron fittings of `kg`: steel and iron move it (without physics there are none). */
    crate(x, z, side, kg, y = 0) { crates.push({ x, y: y + side / 2 + 0.01, z, side, kg }); },
    /** The cloth that marks where each skill is tried: its drawing over the colour of its metal. */
    banner(x, z, skill, ry = 0) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 224;
      const ctx = c.getContext('2d'), info = find(skill), metal = info?.metal ?? skill, col = METALS[metal]?.color ?? [0.8, 0.7, 0.5];
      const cloth = ctx.createLinearGradient(0, 0, 0, 224);
      cloth.addColorStop(0, '#2a211c'); cloth.addColorStop(1, '#15110f');
      ctx.fillStyle = cloth; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(128, 0); ctx.lineTo(128, 190); ctx.lineTo(64, 224); ctx.lineTo(0, 190); ctx.fill();
      ctx.strokeStyle = '#b89f73'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(8, 184); ctx.lineTo(64, 211); ctx.lineTo(120, 184); ctx.lineTo(120, 4); ctx.stroke();
      if (info) skillIcon(pen(ctx), [64, 98], 40, skill, metal, lightened(col, 0.25));
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }));
      m.position.set(x, 2.95, z); m.rotation.y = ry; m.castShadow = true;
      scene.add(m);
      const a = Math.cos(ry), b = -Math.sin(ry);
      s.metal(new THREE.CylinderGeometry(0.06, 0.09, 4.5, 8), x - 0.85 * a, 2.25, z - 0.85 * b);
      s.metal(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 6), x - 0.05 * a, 4.15, z - 0.05 * b, { ry, rz: Math.PI / 2 });
      s.metal(new THREE.SphereGeometry(0.13, 10, 8), x - 0.85 * a, 4.55, z - 0.85 * b);
    },
    /** A golden ring on the floor: a place to reach. */
    goal(x, z, r = 1.6, y = 0) {
      const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8bd62, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 48, 1, true).translate(0, 1.1, 0), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float v; void main() { v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying float v; void main() { gl_FragColor = vec4(vec3(0.95, 0.72, 0.34) * 0.5 * pow(1.0 - v, 3.0), 1.0); }' }));
      m.position.set(x, y + 0.05, z); glow.position.copy(m.position);
      m.visible = glow.visible = false;
      scene.add(m, glow);
      return { at: [x, y, z], r, show(on) { m.visible = glow.visible = on; } };
    },
    /** A distant silhouette (spires of Kredik Shaw), behind the houses. */
    spires(x, z, scale = 1) {
      for (const [dx, dz, r, h] of [[0, 0, 7, 92], [-13, 5, 4, 64], [12, 3, 4.5, 72], [-24, 9, 3, 45], [23, 8, 3.4, 52], [5, 14, 3, 40], [-7, 13, 2.6, 36]]) {
        const g = new THREE.ConeGeometry(r * scale, h * scale, 7).translate(x + dx * scale, h * scale / 2, z + dz * scale).toNonIndexed();
        ground.push(tint(g, MAT.ROCK, 0x6a625e));
      }
    },
    build() {
      const meshes = [...extra], paintMat = createPaint({ vertexColors: true });
      const add = (parts, mat, solid, shadow = true) => {
        if (!parts.length) return;
        const m = new THREE.Mesh(mergeGeometries(parts), mat);
        m.castShadow = shadow; m.receiveShadow = true;
        scene.add(m);
        if (solid) meshes.push(m);
      };
      add(ground, paintMat, false, false);
      add(painted, paintMat, true);
      add(houses, createHouseMaterial(), true);
      add(ironSolid, iron, true);
      add(ironLoose, iron, false);
      meshes.push(...kit.build(scene));
      // the loose crates: their own floor in the physics and a fresh body each time the station starts again
      const live = [];
      let pieces = null, drawn = null;
      if (physics && crates.length) {
        const zs = crates.map((c) => c.z), xs = crates.map((c) => c.x), w = Math.max(...xs) - Math.min(...xs) + 90, d = Math.max(...zs) - Math.min(...zs) + 90;
        physics.addBox({ size: [w, 1, d], position: [(Math.max(...xs) + Math.min(...xs)) / 2, -0.5, (Math.max(...zs) + Math.min(...zs)) / 2], fixed: true, friction: 0.6 });
        drawn = createBodyDraw(scene, new THREE.BoxGeometry(1, 1, 1), crates.length);
        for (const c of crates) {
          const size = [c.side, c.side, c.side], solid = { body: null, size, nudge: c.kg < 70 ? c.kg : 0 };
          const make = () => physics.addBox({ size, position: [c.x, c.y, c.z], density: c.kg / 1000 / c.side ** 3, friction: 0.5 });
          solid.body = make();
          const item = registry.add({ kind: 'body', metal: 'iron', position: new THREE.Vector3(c.x, c.y, c.z), mass: c.kg, label: `caja de ${c.kg} kg`, ref: { body: solid.body, mass: c.kg / 1000, size } });
          const i = drawn.add(solid.body, size, c.kg < 30 ? 0xa07c50 : c.kg < 100 ? 0x6e5a45 : 0x45403b);
          solids.push(solid);
          live.push({ item, home: new THREE.Vector3(c.x, c.y, c.z), kg: c.kg, reset() {
            if (solid.body.alive) solid.body.remove();
            solid.body = item.ref.body = drawn.bodies[i] = make();
            item.position.copy(this.home);
          } });
        }
        pieces = { solids, update: (dt) => physics.update(dt), draw() { drawn.draw(); for (const c of live) if (c.item.ref.body.alive) c.item.position.fromArray(c.item.ref.body.position); } };
      }
      return { meshes, solids, pieces, crates: live, resetCrates() { for (const c of live) if (!c.item.ref.body.alive || c.item.position.distanceTo(c.home) > 0.5) c.reset(); } };
    },
  };
  return s;
}
