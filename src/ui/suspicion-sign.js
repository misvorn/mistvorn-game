// LG13 (Gabi): la sospecha de un guardia sobre su cabeza (L87, la lógica es de Lucho: `npc.susp = { level 0-1, stage }`). Un ojo que se va
// llenando de abajo hacia arriba con la sospecha; cada etapa tiene su forma, así se distingue de lejos y sin color:
//   dudando ('suspect'): un ojo entrecerrado, pálido, que se llena · buscando ('search'): abierto, ámbar, con la pupila que va y viene
//   alarma ('alarm'): bien abierto, rojo, lleno, con rayos alrededor y un latido.
// Con estaño (a través de paredes, SIGHT_VIEW en npc.js) se ve como percepción: sin el borde negro, con un halo del color del estaño
// que respira, apenas difuminado.
//   const sign = createSuspicionSign(scene);   cada cuadro: sign.update({ stage, level, at, through, far, time })   ·   sign.dispose()
import * as THREE from 'three';
import { METALS } from '../allomancy/metals.js';

export const SUSPICION = {
  SIZE: 0.42,      // m, de cerca
  GROW: 0.018,     // m por metro de distancia: de lejos no se achica tanto (se lee a 40 m)
  MAX: 1.3,
  OPEN: { suspect: 0.42, search: 0.72, alarm: 1 },
  COLOR: { suspect: '#dfe3ea', search: '#e8c45a', alarm: '#e0443a' },
  STEPS: 24,       // (cuántos niveles distintos de llenado se dibujan)
};
const TIN = `rgb(${METALS.tin.color.map((v) => Math.round(v * 255)).join(',')})`;
const PX = 128;

export function createSuspicionSign(scene) {
  const c = document.createElement('canvas'); c.width = c.height = PX;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false, fog: false }));
  sprite.renderOrder = 13; sprite.visible = false; scene.add(sprite);
  let key = '';
  const cam = new THREE.Vector3();

  function draw(stage, fill, look, tin) {
    const open = SUSPICION.OPEN[stage], color = SUSPICION.COLOR[stage];
    const cx = PX / 2, cy = PX * 0.56, w = PX * 0.4, h = PX * 0.3 * open;
    g.clearRect(0, 0, PX, PX);
    const eye = () => { g.beginPath(); g.moveTo(cx - w, cy); g.quadraticCurveTo(cx, cy - h * 2, cx + w, cy); g.quadraticCurveTo(cx, cy + h * 2, cx - w, cy); g.closePath(); };
    g.save();
    if (tin) { g.shadowColor = TIN; g.shadowBlur = 14; }
    // adentro: oscuro, y lo lleno desde abajo hasta el nivel
    eye(); g.fillStyle = tin ? 'rgba(20,24,18,0.35)' : 'rgba(10,9,12,0.6)'; g.fill();
    g.save(); eye(); g.clip();
    const top = cy + h - 2 * h * fill;
    g.globalAlpha = tin ? 0.7 : 0.9; g.fillStyle = color; g.fillRect(0, top, PX, PX);
    g.globalAlpha = 1;
    // la pupila: oscura sobre lo lleno, del color sobre lo vacío
    const px = cx + look * w * 0.45, r = Math.min(h * 0.75, PX * 0.11);
    g.beginPath(); g.arc(px, cy, r, 0, Math.PI * 2); g.fillStyle = 'rgba(12,10,14,0.92)'; g.fill();
    g.restore();
    // el borde: negro grueso y del color encima (con estaño, solo el color con su halo)
    if (!tin) { eye(); g.lineWidth = 11; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.stroke(); }
    eye(); g.lineWidth = tin ? 4 : 5; g.strokeStyle = color; g.stroke();
    if (stage === 'alarm') {   // los rayos: solo la alarma los tiene
      g.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.42, r0 = h * 1.25 + 6, r1 = r0 + PX * 0.12;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0 * 1.2, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1 * 1.2, cy + Math.sin(a) * r1);
        if (!tin) { g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.stroke(); }
        g.lineWidth = tin ? 4 : 5; g.strokeStyle = color; g.stroke();
      }
    }
    g.restore();
    tex.needsUpdate = true;
  }

  return {
    /** stage: null para ocultarlo. at: el punto sobre la cabeza. camera: para el tamaño según la distancia. */
    update({ stage, level = 0, at, through = false, camera = null, time = 0 }) {
      sprite.visible = !!stage;
      if (!stage) return;
      const fill = stage === 'alarm' ? 1 : Math.round(THREE.MathUtils.clamp(level, 0, 1) * SUSPICION.STEPS) / SUSPICION.STEPS;
      const look = stage === 'search' ? Math.round(Math.sin(time * 2.4) * 4) / 4 : 0;
      const k = `${stage}|${fill}|${look}|${through}`;
      if (k !== key) { key = k; draw(stage, fill, look, through); }
      sprite.position.copy(at);
      const d = camera ? camera.getWorldPosition(cam).distanceTo(at) : 0;
      const beat = stage === 'alarm' ? 1 + 0.12 * Math.max(Math.sin(time * 7), 0) : 1;
      sprite.scale.setScalar(Math.min(SUSPICION.SIZE + d * SUSPICION.GROW, SUSPICION.MAX) * beat);
      sprite.material.depthTest = !through;
      sprite.material.opacity = through ? 0.62 + 0.22 * Math.sin(time * 2.2) : 1;   // (estaño: respira, como una percepción)
    },
    dispose() { scene.remove(sprite); sprite.material.dispose(); tex.dispose(); },
  };
}
