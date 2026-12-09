// El hilo aparte de la navmesh (FL2): genera la ventana sin trabar el cuadro. Recibe { positions, indices }, devuelve { navMesh }.
import { generate } from './navmesh.js';

self.onmessage = (e) => {
  try { self.postMessage({ navMesh: generate(e.data) }); } catch (err) { self.postMessage({ error: String(err?.stack ?? err) }); }
};
