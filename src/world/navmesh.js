// La navmesh de los NPC (FL2): para que rodeen una casa en vez de pegarse a la pared. Se genera con navcat desde la
// misma geometría fija que el controlador (las mallas que no se atraviesan) más el terreno, en una ventana de WINDOW m
// alrededor de quien se mira (el jugador): al alejarse del centro más de RECENTER m se rehace la ventana. Un NPC fuera de
// la ventana no encuentra camino y va derecho, como antes.
//   const nav = createNavigator({ heightAt, meshes });
//   nav.update(player.position)             cada cuadro: rehace la ventana si hace falta
//   nav.route(desde, hasta, out)            el siguiente punto del camino (Vector3) o null (ir derecho)
//   nav.invalidate()                        la geometría cambió (una brecha): se rehace en el próximo update
//   nav.stats                               { builds, lastMs, polys, window }
import * as THREE from 'three';
import { DEFAULT_QUERY_FILTER, findPath } from 'navcat';
import { generateSoloNavMesh } from 'navcat/blocks';

export const NAV = {
  WINDOW: 96,       // lado de la ventana (m)
  RECENTER: 20,      // cuánto se aleja el centro antes de rehacerla (m)
  CELL: 0.5, CELL_H: 0.25,
  RADIUS: 0.35, HEIGHT: 1.8, CLIMB: 0.35, SLOPE: 45,   // el NPC: radio, alto, escalón (STEP_UP del controlador) y pendiente
  GROUND_STEP: 2,    // el terreno se muestrea cada tanto (m)
  SKIP_ABOVE: 2.4,   // los triángulos todos más altos que esto sobre el suelo no cuentan (m)
  CORNER: 0.6,       // llegó a un punto del camino a esta distancia (m)
};

/** Los triángulos de las mallas que caen en la caja, en coordenadas del mundo: [positions, indices]. Se saltean los que
 *  están todos a más de `skipAbove` m sobre el suelo (techos y pisos altos: nadie camina por ahí ni le tapan el paso al
 *  que anda abajo), que son la mayoría y lo que más tarda en rasterizar. */
function trianglesIn(meshes, box, boxes, heightAt, skipAbove) {
  const pos = [], idx = [], vs = [];
  const a = new THREE.Vector3();
  meshes.forEach((m, i) => {
    if (!boxes[i].intersectsBox(box)) return;
    const g = m.geometry, p = g.attributes.position, ix = g.index;
    const n = ix ? ix.count : p.count;
    vs.length = 0;
    for (let k = 0; k < p.count; k++) { a.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); vs.push(a.x, a.y, a.z); }
    const get = (k) => (ix ? ix.getX(k) : k);
    for (let k = 0; k + 2 < n; k += 3) {
      const i0 = get(k), i1 = get(k + 1), i2 = get(k + 2);
      let low = false;
      for (const j of [i0, i1, i2]) if (vs[j * 3 + 1] < heightAt(vs[j * 3], vs[j * 3 + 2]) + skipAbove) { low = true; break; }
      if (!low) continue;
      const base = pos.length / 3;
      for (const j of [i0, i1, i2]) pos.push(vs[j * 3], vs[j * 3 + 1], vs[j * 3 + 2]);
      idx.push(base, base + 1, base + 2);
    }
  });
  return [pos, idx];
}

/** La navmesh de una geometría ({ positions, indices }): navcat con las medidas del NPC. Corre en el worker. */
export function generate(input) {
  const N = NAV;
  const walkableRadiusVoxels = Math.ceil(N.RADIUS / N.CELL), walkableClimbVoxels = Math.ceil(N.CLIMB / N.CELL_H), walkableHeightVoxels = Math.ceil(N.HEIGHT / N.CELL_H);
  return generateSoloNavMesh(input, {
    cellSize: N.CELL, cellHeight: N.CELL_H,
    walkableRadiusWorld: N.RADIUS, walkableRadiusVoxels, walkableClimbWorld: N.CLIMB, walkableClimbVoxels,
    walkableHeightWorld: N.HEIGHT, walkableHeightVoxels, walkableSlopeAngleDegrees: N.SLOPE, borderSize: 0,
    minRegionArea: 8, mergeRegionArea: 20, maxSimplificationError: 1.3, maxEdgeLength: 12, maxVerticesPerPoly: 5,
    detailSampleDistance: N.CELL * 6, detailSampleMaxError: N.CELL_H,
  }).navMesh;
}

export function createNavigator({ heightAt, meshes = [], useWorker = true }) {
  const N = NAV;
  for (const m of meshes) m.updateMatrixWorld(true);
  const boxes = meshes.map((m) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); });
  let navMesh = null, win = null, center = null, dirty = true, building = false, pendingJob = null, worker = null;
  if (typeof Worker !== 'undefined' && useWorker) {
    worker = new Worker(new URL('./navmesh-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { if (e.data.error) { console.warn('navmesh', e.data.error); building = false; return; } install(e.data.navMesh, pendingJob); };
  }
  const stats = { builds: 0, lastMs: 0, polys: 0, window: null };
  const half = [0.8, 2.2, 0.8];

  /** Junta la geometría de la ventana (triángulos de las mallas más el terreno). */
  function prepare(cx, cz) {
    const t0 = performance.now(), h = N.WINDOW / 2;
    const box = new THREE.Box3(new THREE.Vector3(cx - h, -50, cz - h), new THREE.Vector3(cx + h, 500, cz + h));
    const [pos, idx] = trianglesIn(meshes, box, boxes, heightAt, N.SKIP_ABOVE);
    stats.tris = idx.length / 3;
    const tGeo = performance.now();
    // el terreno: una grilla (dos triángulos por celda)
    const n = Math.round(N.WINDOW / N.GROUND_STEP), base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = cx - h + i * N.GROUND_STEP, z = cz - h + j * N.GROUND_STEP;
      pos.push(x, heightAt(x, z), z);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const p = base + j * (n + 1) + i;
      idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);   // (cara hacia arriba)
    }
    const pendingBuild = { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
    stats.geoMs = +(performance.now() - t0).toFixed(0);
    return { input: pendingBuild, t0, cx, cz, h };
  }

  /** Pone la navmesh lista (de este hilo o del worker). */
  function install(navMeshNew, job) {
    navMesh = navMeshNew; center = { x: job.cx, z: job.cz }; win = job.h; dirty = false; building = false;
    stats.builds++; stats.lastMs = +(performance.now() - job.t0).toFixed(0); stats.polys = Object.keys(navMesh.nodes ?? {}).length; stats.window = [job.cx, job.cz];
  }

  /** Arma la ventana alrededor de (cx, cz): en un worker si hay (sin trabar el cuadro) o, si no, ahora mismo. */
  function start(cx, cz) {
    building = true;
    const job = prepare(cx, cz);
    if (worker) { worker.postMessage({ positions: job.input.positions, indices: job.input.indices }, [job.input.positions.buffer, job.input.indices.buffer]); pendingJob = job; }
    else install(generate(job.input), job);
  }
  const api = {
    stats, corner: N.CORNER,
    enabled: true,
    get ready() { return api.enabled && !!navMesh; },
    /** Rehace la ventana si el centro (x, z) se alejó del suyo (o si la geometría cambió). */
    update(p) {
      if (building) return;
      if (dirty || !center || Math.hypot(p.x - center.x, p.z - center.z) > N.RECENTER) start(p.x, p.z);
    },
    invalidate() { dirty = true; },
    /** ¿Está (x, z) dentro de la ventana, con margen? */
    covers(x, z, margin = 4) { return !!center && Math.abs(x - center.x) < win - margin && Math.abs(z - center.z) < win - margin; },
    /** El camino de `from` a `to`: sus puntos (Vector3[]), o null si no hay (fuera de la ventana o sin conexión). */
    path(from, to) {
      if (!api.ready || !api.covers(from.x, from.z) || !api.covers(to.x, to.z)) return null;
      const r = findPath(navMesh, [from.x, from.y, from.z], [to.x, to.y, to.z], half, DEFAULT_QUERY_FILTER);
      if (!r.success || r.path.length < 2) return null;
      return r.path.map((q) => new THREE.Vector3(q.position[0], q.position[1], q.position[2]));
    },
  };
  return api;
}
