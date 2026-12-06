// Experimento de red (L10), con `?red`: cada cliente manda dónde está su jugador 20 veces por segundo al relevo
// (tools/red-relay.mjs) y dibuja a los demás como fantasmas, interpolados DELAY ms atrás para que se muevan parejo.
// Autoridad del cliente: cada uno manda sobre su jugador. Un ping por segundo mide la ida y vuelta.
//   const net = createNet({ scene, player });   cada cuadro: net.update();
import * as THREE from 'three';

const SEND_EVERY = 50, PING_EVERY = 1000, DELAY = 100, FORGET = 3000;   // ms

export function createNet({ scene, player }) {
  const id = Math.random().toString(36).slice(2, 8);
  const peers = new Map();   // id → { snaps: [{ at, x, y, z }], mesh, last }
  const ghost = new THREE.CapsuleGeometry(0.3, 1.1, 4, 8), ghostMat = new THREE.MeshStandardMaterial({ color: 0x6fa8ff });
  const api = { id, peers, rtt: null, sent: 0, received: 0 };
  const send = (msg) => { api.sent++; fetch('/red/send', { method: 'POST', body: JSON.stringify(msg), keepalive: true }).catch(() => {}); };

  const stream = new EventSource('/red/stream');
  stream.onmessage = (e) => {
    const m = JSON.parse(e.data), now = performance.now();
    if (m.id === id) { if (m.ping) api.rtt = now - m.ping; return; }
    if (m.ping) return;
    api.received++;
    let p = peers.get(m.id);
    if (!p) {
      p = { snaps: [], mesh: new THREE.Mesh(ghost, ghostMat) };
      scene.add(p.mesh); peers.set(m.id, p);
    }
    p.last = now;
    p.snaps.push({ at: now, x: m.x, y: m.y, z: m.z });
    if (p.snaps.length > 20) p.snaps.shift();
  };

  let lastSend = 0, lastPing = 0;
  api.update = () => {
    const now = performance.now(), pos = player.position;
    if (now - lastSend >= SEND_EVERY) { lastSend = now; send({ id, x: pos.x, y: pos.y, z: pos.z }); }
    if (now - lastPing >= PING_EVERY) { lastPing = now; send({ id, ping: now }); }
    const at = now - DELAY;
    for (const [pid, p] of peers) {
      if (now - p.last > FORGET) { scene.remove(p.mesh); peers.delete(pid); continue; }
      // el par de instantáneas alrededor de `at`; si todavía no llegó la siguiente, se queda en la última
      let a = p.snaps[0], b = null;
      for (const s of p.snaps) { if (s.at <= at) a = s; else { b = s; break; } }
      b ??= a;
      const k = b.at > a.at ? THREE.MathUtils.clamp((at - a.at) / (b.at - a.at), 0, 1) : 1;
      p.mesh.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + 0.85, a.z + (b.z - a.z) * k);
    }
  };
  /** Dónde se ve a otro jugador ahora (los pies), o null. */
  api.ghostAt = (pid) => {
    const p = peers.get(pid);
    return p ? p.mesh.position.clone().setY(p.mesh.position.y - 0.85) : null;
  };
  return api;
}
