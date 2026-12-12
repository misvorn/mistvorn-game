// Los modificadores en pantalla (Gabi, LG6-LG9, provisional): cuando un poder te pone o le pone a alguien un efecto,
// sube sobre su cabeza el ícono de la habilidad (glyphs.js, el mismo de la barra) con lo que cambia ("Marcado · +25 %
// daño tuyo", "Dormido", "+25 % velocidad"). Aparece con un golpe chico, sube despacio y se desvanece; si le caen
// varios juntos, se apilan. HTML encima del lienzo, como la mira. Lo llama vfx.js (`fx.popup`).
//   const popups = createEffectPopups({ camera });   popups.show({ who, skill, text });   cada cuadro: popups.update(dt)
import * as THREE from 'three';
import { pen, skillIcon, css } from './glyphs.js';
import { METALS } from '../allomancy/metals.js';

const LIFE = 1.9, FADE_IN = 0.15, FADE_OUT = 0.6, RISE = 0.15, STACK = 30;
const CSS = `
.fp{position:fixed;left:0;top:0;pointer-events:none;z-index:4;display:flex;align-items:center;gap:6px;
  font:600 13px Georgia,'Times New Roman',serif;color:#f1e6d0;letter-spacing:.02em;white-space:nowrap;
  text-shadow:0 0 3px #000,0 0 7px rgba(0,0,0,.9);opacity:0;will-change:transform,opacity}
.fp canvas{width:26px;height:26px;border-radius:50%;
  background:radial-gradient(circle,rgba(24,19,14,.8) 55%,rgba(24,19,14,.35));box-shadow:0 0 0 1px var(--c),0 0 9px var(--c)}
.fp b{color:var(--c);font-weight:600}`;

export function createEffectPopups({ camera }) {
  const live = [], at = new THREE.Vector3();
  let styled = false;
  return {
    /** who: { position, height? }; skill: su id (el metal sale del prefijo); text: lo que cambia ("Nombre · modificador"). */
    show({ who, skill, text, life = LIFE, above = 0.9 }) {
      if (typeof document === 'undefined' || !who?.position || !text) return;
      if (live.some((p) => p.who === who && p.text === text && p.t < 0.5)) return;   // (el mismo, dos veces seguidas)
      if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); styled = true; }
      const metal = skill.split('_')[0], col = METALS[metal]?.color ?? [0.9, 0.85, 0.7];
      const el = document.createElement('div');
      el.className = 'fp';
      el.style.setProperty('--c', css(col));
      const icon = document.createElement('canvas');
      icon.width = icon.height = 52;
      skillIcon(pen(icon.getContext('2d')), [26, 26], 21, skill, metal, col);
      const [name, mod] = text.split(' · '), label = document.createElement('span');
      label.textContent = mod ? `${name} · ` : name;
      if (mod) { const b = document.createElement('b'); b.textContent = mod; label.append(b); }
      el.append(icon, label);
      document.body.append(el);
      live.push({ el, who, text, t: 0, life, above, stack: live.filter((p) => p.who === who).length });
    },
    update(dt) {
      const placed = [];
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.t += dt;
        if (p.t >= p.life || !p.who.position) { p.el.remove(); live.splice(i, 1); }
      }
      // (los tuyos primero: no se corren por los de los que están lejos detrás)
      for (const p of [...live].sort((a, b) => a.above - b.above)) {
        at.copy(p.who.position);
        at.y += (p.who.height ?? 1.8) + p.above + p.t * RISE;
        const far = camera.position.distanceTo(p.who.position);
        at.project(camera);
        if (at.z > 1 || Math.abs(at.x) > 1.2 || Math.abs(at.y) > 1.2) { p.el.style.opacity = '0'; continue; }
        const x = (at.x * 0.5 + 0.5) * innerWidth, size = THREE.MathUtils.clamp(9 / far, 0.7, 1), w = p.el.offsetWidth * size;
        let y = (-at.y * 0.5 + 0.5) * innerHeight - p.stack * STACK * size;
        // (los de varios juntos, lejos: el que se pisa con otro sube)
        for (let k = 0; k < 6; k++) { const hit = placed.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < 26 * size); if (!hit) break; y = hit.y - 28 * size; }
        placed.push({ x, y, w });
        const shown = Math.min(p.t / FADE_IN, 1) * Math.min((p.life - p.t) / FADE_OUT, 1), pop = size * (1 + 0.3 * Math.max(1 - p.t / 0.2, 0));
        p.el.style.opacity = String(shown);
        p.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) scale(${pop})`;
      }
    },
  };
}
