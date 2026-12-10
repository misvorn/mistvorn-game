// Ventana de stats (J, L69): los 5 stats con su valor y los puntos del pozo de stat (uno por nivel), con + y − gratis.
// Funcional y simple; el aspecto lo mejora LG10. J o Esc la cierran; mientras está abierta el ratón y las teclas son de ella.
//   const sw = createStatsWindow({ progress, stats, slots, canvas });   sw.toggle()
import { STATS, STAT_IDS, STAT_PER_POINT } from '../character/stats.js';

const CSS = `
.st{position:fixed;inset:0;z-index:30;display:none;background:rgba(4,5,8,.6);font:14px system-ui,sans-serif;color:#dfe3ea}
.st.open{display:flex}.st *{box-sizing:border-box}
.st-win{margin:auto;width:min(560px,94vw);display:flex;flex-direction:column;gap:10px;padding:16px 18px;background:rgba(9,10,14,.98);border:1px solid rgba(115,184,255,.4);border-radius:8px}
.st-title{font-size:26px;color:#73b8ff}.st-dim{color:#9a9eab;font-size:12.5px}.st-free{color:#c7a8ff;font-size:18px}
.st-row{display:grid;grid-template-columns:1fr 54px 40px 30px 30px;gap:8px;align-items:center;padding:6px 8px;background:#12141b;border:1px solid #2a2e3a;border-radius:6px}
.st-row b{font-size:18px;text-align:right}.st-row span.pts{text-align:right;color:#9a9eab}
.st button{font:inherit;color:#dfe3ea;background:#1b1e27;border:1px solid #3a3f4d;border-radius:4px;padding:4px 0;cursor:pointer}
.st button:hover:not(:disabled){border-color:#73b8ff}.st button:disabled{opacity:.35;cursor:default}
`;

export function createStatsWindow({ progress, stats, slots = null, canvas = null }) {
  if (!document.getElementById('st-css')) { const st = document.createElement('style'); st.id = 'st-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div');
  root.className = 'st';
  root.innerHTML = `<div class="st-win" role="dialog" aria-label="Estadísticas"><div class="st-title">Estadísticas</div>
    <div><span class="st-free"></span> <span class="st-dim">· un punto por nivel · se reasignan gratis · el equipo también suma</span></div>
    <div class="st-rows"></div>
    <div style="display:flex;gap:10px;align-items:center"><button data-act="respec" style="padding:5px 12px">Devolver todos los puntos</button><span class="st-dim" style="flex:1;text-align:right">J · Esc  cerrar</span></div></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  function refresh() {
    if (!root.classList.contains('open')) return;
    const free = progress.statPointsFree();
    $('.st-free').textContent = `Puntos de stat libres: ${free}`;
    $('.st-rows').innerHTML = STAT_IDS.map((id) => `<div class="st-row" title="${STATS[id].hint}"><span>${STATS[id].name}</span><b>${stats.stat(id)}</b>
      <span class="pts">${progress.statLevel(id)} pt</span><button data-up="${id}" ${progress.canRaiseStat(id) ? '' : 'disabled'}>+</button><button data-down="${id}" ${progress.statLevel(id) > 0 ? '' : 'disabled'}>−</button></div>`).join('');
  }
  progress.on(refresh);
  root.addEventListener('click', (e) => {
    if (e.target === root) return toggle(false);
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.up) progress.raiseStat(b.dataset.up);
    else if (b.dataset.down) progress.lowerStat(b.dataset.down);
    else if (b.dataset.act === 'respec') progress.respecStats();
    refresh();
  });
  addEventListener('keydown', (e) => {
    const open = root.classList.contains('open');
    if (e.code === 'KeyJ' && !e.ctrlKey && !e.repeat && !document.querySelector('.wp.open,.sk.open,.inv.open') && !e.target.matches?.('input, textarea')) { e.preventDefault(); return toggle(!open); }
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); toggle(false); }
  }, true);
  function toggle(open = !root.classList.contains('open')) {
    root.classList.toggle('open', open);
    if (slots) slots.blocked = open;
    if (open) { slots?.releaseAll(); document.exitPointerLock?.(); refresh(); }
    else canvas?.requestPointerLock?.()?.catch?.(() => {});
  }
  return { root, toggle, refresh, get open() { return root.classList.contains('open'); } };
}
