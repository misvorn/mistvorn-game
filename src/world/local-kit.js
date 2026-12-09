// Edificios armados en coordenadas locales (x, z en el edificio, y sobre el piso `y0`), girados `yaw` y puestos en (x, z) del
// mundo: cajas, tramos de muro con aberturas, rampas, cilindros, conos y techos a dos aguas, con color por vértice. Una malla
// sólida (con colisión) y otra que brilla.
//   const k = createLocal({ x, z, yaw, y0 });  k.span(x0, y0, z0, x1, y1, z1, color);  ...  const [solid] = k.build(scene);
//   k.world(lx, lz) → [x, z] del mundo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function createLocal({ x, z, yaw = 0, y0 = 0 }) {
  const solid = [], glow = [], c = new THREE.Color();
  const put = (g, color, list = solid) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  };
  const k = {
    world: (lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)],
    /** Caja entre dos esquinas (y relativa al piso). */
    span(ax, ay, az, bx, by, bz, color, kind = 'solid') {
      const list = kind === 'glow' ? glow : solid;
      put(new THREE.BoxGeometry(bx - ax, by - ay, bz - az).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), color, list);
    },
    /** Muro recto a lo largo de x o z (de a a b), de ya a yb, con aberturas [desde, hasta, altura] medidas desde a. */
    wall(ax, az, bx, bz, ya, yb, t, color, openings = []) {
      const alongX = Math.abs(bx - ax) > Math.abs(bz - az), len = alongX ? bx - ax : bz - az, dir = Math.sign(len), L = Math.abs(len);
      const seg = (s0, s1, y0_, y1_) => {
        if (s1 - s0 < 1e-6) return;
        const p0 = (alongX ? ax : az) + dir * s0, p1 = (alongX ? ax : az) + dir * s1;
        if (alongX) k.span(Math.min(p0, p1), y0_, az - t / 2, Math.max(p0, p1), y1_, az + t / 2, color);
        else k.span(ax - t / 2, y0_, Math.min(p0, p1), ax + t / 2, y1_, Math.max(p0, p1), color);
      };
      let at = 0;
      for (const [o0, o1, top] of [...openings].sort((p, q) => p[0] - q[0])) {
        seg(at, o0, ya, yb); seg(o0, o1, top, yb); at = o1;
      }
      seg(at, L, ya, yb);
    },
    /** Rampa de ancho x0..x1 que baja de (zTop, yTop) a (zBot, yBot). */
    ramp(x0, x1, zTop, yTop, zBot, yBot, color, thick = 0.2) {
      const dz = zBot - zTop, dy = yBot - yTop, len = Math.hypot(dz, dy), a = -Math.atan(dy / dz);
      const g = new THREE.BoxGeometry(x1 - x0, thick, len).translate(0, -thick / 2, 0).rotateX(a);
      put(g.translate((x0 + x1) / 2, (yTop + yBot) / 2, (zTop + zBot) / 2), color);
    },
    /** Rampa a lo largo de x, de ancho z0..z1: sube de (xBot, yBot) a (xTop, yTop). */
    rampX(xBot, yBot, xTop, yTop, z0, z1, color, thick = 0.2) {
      const dx = xTop - xBot, dy = yTop - yBot, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const g = new THREE.BoxGeometry(len, thick, z1 - z0).translate(0, -thick / 2, 0).rotateZ(a);
      put(g.translate((xBot + xTop) / 2, (yBot + yTop) / 2, (z0 + z1) / 2), color);
    },
    cyl(cx, cz, r0, r1, ya, yb, color, seg = 14, list = solid) { put(new THREE.CylinderGeometry(r1, r0, yb - ya, seg).translate(cx, (ya + yb) / 2, cz), color, list); },
    cone(cx, cz, r, ya, h, color, seg = 14) { put(new THREE.ConeGeometry(r, h, seg).translate(cx, ya + h / 2, cz), color); },
    /** Techo a dos aguas con el caballete a lo largo de z (o de x si `alongX`). */
    gable(ax, az, bx, bz, ya, rise, color, alongX = false) {
      const g = new THREE.BufferGeometry(), A = [ax, ya, az], B = [bx, ya, az], C = [bx, ya, bz], D = [ax, ya, bz];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const R0 = alongX ? [ax, ya + rise, mz] : [mx, ya + rise, az], R1 = alongX ? [bx, ya + rise, mz] : [mx, ya + rise, bz];
      // dos faldones y dos frontones (se dibujan de los dos lados: el material va en DoubleSide por el sólido)
      const tris = alongX
        ? [A, B, R1, A, R1, R0, D, R0, R1, D, R1, C, A, R0, D, B, C, R1]
        : [A, D, R1, A, R1, R0, B, R0, R1, B, R1, C, A, B, R0, D, R1, C];
      g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
      g.computeVertexNormals();
      put(g, color);
    },
    /** Junta lo cargado y lo pone en la escena; devuelve [sólida]. */
    build(scene) {
      const place = (parts, mat, shadow) => {
        if (!parts.length) return null;
        const g = mergeGeometries(parts).rotateY(yaw).translate(x, y0, z);
        const m = new THREE.Mesh(g, mat);
        m.castShadow = shadow; m.receiveShadow = true;
        scene.add(m);
        return m;
      };
      const s = place(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), true);
      place(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
      return s ? [s] : [];
    },
  };
  return k;
}
