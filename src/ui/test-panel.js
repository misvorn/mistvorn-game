// Panel de prueba del personaje (L47): la tecla º (Backquote) lo abre y lo cierra. Desde el 2026-12-09 (Lucho) está
// siempre, no solo con ?test, ?capture o ?debug; se mueve arrastrando el título (el lugar queda guardado).
// Para probar sin que sea tedioso: ver y cambiar la vida, la resistencia, las monedas, la reserva de cada metal y el
// nivel, y fijarlos (cada cuadro vuelven al valor puesto: no bajan). "Sin recargas" deja usar las habilidades seguido.
// L57: los trucos que estaban en el menú de Escape (apagar metales, experiencia, todo al máximo, vida fija).
// L53: enemigos (soldado y cada alomántico) a 10 m adelante, y sacarlos a todos.
// Abierto, suelta el mouse y las teclas no usan habilidades.
//   const panel = createTestPanel({ vitals, coins, metals, progress, slots, enemies });   cada cuadro: panel.update()
import { METALS, METAL_IDS } from '../allomancy/metals.js';

const CSS = `
.tp{position:fixed;top:56px;left:12px;z-index:25;display:none;width:330px;max-height:calc(100vh - 80px);overflow:auto;
  background:rgba(24,19,16,.94);border:1px solid #6b5a4a;border-radius:8px;padding:10px 12px;font:12px system-ui,sans-serif;color:#f0e6d8}
.tp.open{display:block}
.tp h2{margin:0 0 6px;font-size:14px;font-weight:600;cursor:move;user-select:none;touch-action:none}
.tp-row{display:grid;grid-template-columns:86px 52px 64px auto;gap:6px;align-items:center;margin:4px 0}
.tp-row>span:first-child{opacity:.8}
.tp-row b{font-weight:600;text-align:right}
.tp input[type=number]{width:60px;padding:2px 4px;font:inherit;color:inherit;background:#2e2520;border:1px solid #6b5a4a;border-radius:3px}
.tp label{display:flex;gap:4px;align-items:center;cursor:pointer;opacity:.9}
.tp button{margin:4px 4px 0 0;padding:4px 8px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;border:1px solid #6b5a4a;background:#2e2520}
.tp button:hover{background:#3d3129}
.tp hr{border:0;border-top:1px solid #4a3d33;margin:8px 0}
`;

export function createTestPanel({ vitals, coins, metals, progress, slots, enemies = null }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'tp';
  root.innerHTML = '<h2 title="Arrastrá para moverlo">Prueba del personaje (º)</h2>';
  document.body.appendChild(root);
  // se mueve arrastrando el título; el lugar se guarda en el navegador
  const head = root.firstChild, PLACE = 'mistvorn.panelPrueba';
  const place = (x, y) => {
    x = Math.min(Math.max(x, 0), innerWidth - 60); y = Math.min(Math.max(y, 0), innerHeight - 30);
    root.style.left = `${x}px`; root.style.top = `${y}px`;
  };
  try { const p = JSON.parse(localStorage.getItem(PLACE)); if (p) place(p[0], p[1]); } catch { /* sin lugar guardado */ }
  head.addEventListener('pointerdown', (e) => {
    const r = root.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const move = (m) => place(m.clientX - dx, m.clientY - dy);
    const up = () => {
      head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up);
      localStorage.setItem(PLACE, JSON.stringify([parseFloat(root.style.left), parseFloat(root.style.top)]));
    };
    head.addEventListener('pointermove', move); head.addEventListener('pointerup', up);
  });

  /** Cada valor: cómo leerlo y escribirlo, y si está fijo (con qué valor). */
  const values = [
    { name: 'Vida', get: () => vitals.health, set: (v) => { vitals.health = Math.min(Math.max(v, 0), vitals.maxHealth); } },
    { name: 'Resistencia', get: () => vitals.stamina, set: (v) => { vitals.stamina = Math.min(Math.max(v, 0), vitals.max); vitals.exhausted = false; } },
    { name: 'Monedas', get: () => coins.held, set: (v) => { coins.held = Math.max(Math.round(v), 0); } },
    ...METAL_IDS.map((m) => ({ name: METALS[m].label, get: () => metals.reserve[m], set: (v) => { metals.reserve[m] = Math.min(Math.max(v, 0), metals.maxReserve(m)); } })),
  ];
  const rows = [];
  for (const val of values) {
    const row = document.createElement('div');
    row.className = 'tp-row';
    row.innerHTML = `<span>${val.name}</span><b></b><input type="number" step="1"><label><input type="checkbox"> fijo</label>`;
    const [shown, input, lock] = [row.querySelector('b'), row.querySelector('input[type=number]'), row.querySelector('input[type=checkbox]')];
    input.addEventListener('change', () => { val.set(+input.value); if (lock.checked) val.locked = +input.value; });
    lock.addEventListener('change', () => { val.locked = lock.checked ? (input.value === '' ? val.get() : +input.value) : null; });
    rows.push({ val, shown, input });
    root.appendChild(row);
  }
  const buttons = (list) => {
    const line = document.createElement('div');
    for (const [text, f] of list) {
      const b = document.createElement('button');
      b.textContent = text;
      b.addEventListener('click', () => { f(); refresh(); });
      line.appendChild(b);
    }
    root.appendChild(line);
  };
  buttons([
    ['Vida y resistencia al máximo', () => { vitals.health = vitals.maxHealth; vitals.stamina = vitals.max; vitals.exhausted = false; }],
    ['Fijar todo', () => { for (const v of values) v.locked = v.get(); }],
    ['Soltar todo', () => { for (const v of values) v.locked = null; }],
  ]);
  buttons([
    ['Metales llenos', () => { for (const m of METAL_IDS) metals.reserve[m] = metals.maxReserve(m); }],
    ['Metales vacíos', () => { for (const m of METAL_IDS) metals.reserve[m] = 0; metals.stopAll(); }],
    ['Apagar metales', () => metals.stopAll()],
    ['1000 monedas', () => { coins.held = 1000; }],
  ]);
  root.appendChild(document.createElement('hr'));
  const level = document.createElement('div');
  level.className = 'tp-row';
  root.appendChild(level);
  buttons([['+100 exp', () => progress.addXp(100)], ['+1 nivel', () => progress.levelUp(1)], ['+10 niveles', () => progress.levelUp(10)],
    ['Todo al máximo', () => progress.fillAll()]]);
  const fixed = document.createElement('label');
  fixed.innerHTML = '<input type="checkbox"> Vida y resistencia fijas (no te cansás ni te morís)';
  fixed.style.marginTop = '8px';
  fixed.querySelector('input').addEventListener('change', (e) => { vitals.fixed = e.target.checked; });
  root.appendChild(fixed);
  const cd = document.createElement('label');
  cd.innerHTML = '<input type="checkbox"> Sin recargas (las habilidades se usan seguido)';
  cd.style.marginTop = '8px';
  cd.querySelector('input').addEventListener('change', (e) => { slots.noCooldown = e.target.checked; });
  root.appendChild(cd);
  let foes = null;
  if (enemies) {
    root.appendChild(document.createElement('hr'));
    foes = document.createElement('div');
    foes.className = 'tp-row';
    root.appendChild(foes);
    buttons(enemies.kinds.map(([kind, name]) => [name, () => enemies.spawn(kind)]));
    buttons([['Sacar enemigos', () => enemies.clear()]]);
  }

  function refresh() {
    for (const { val, shown, input } of rows) {
      shown.textContent = Math.round(val.get());
      if (document.activeElement !== input) input.value = val.locked ?? Math.round(val.get());
      input.parentElement.querySelector('input[type=checkbox]').checked = val.locked != null;
    }
    if (foes) foes.innerHTML = `<span>Enemigos</span><b>${enemies.count}</b><span></span><span>aparecen a 10 m adelante</span>`;
    fixed.querySelector('input').checked = vitals.fixed;
    level.innerHTML = `<span>Nivel</span><b>${progress.level}</b><span></span><span>puntos libres: ${progress.pointsFree()}</span>`;
  }
  function toggle(open = !root.classList.contains('open')) {
    root.classList.toggle('open', open);
    slots.blocked = open;
    if (open) { slots.releaseAll(); document.exitPointerLock?.(); refresh(); }
  }
  addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' || e.repeat || e.ctrlKey) return;
    e.preventDefault();
    toggle();
  });

  let frame = 0;
  return {
    toggle,
    values,
    get open() { return root.classList.contains('open'); },
    /** Cada cuadro: vuelve a poner lo fijo; abierto, refresca lo que muestra (cada 10 cuadros). */
    update() {
      for (const v of values) if (v.locked != null) v.set(v.locked);
      if (root.classList.contains('open') && ++frame % 10 === 0) refresh();
    },
  };
}
