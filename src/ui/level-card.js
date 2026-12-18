// F35: the card of a level (src/levels): on the right, what the power does, its numbers at level 1 and 5, how it is best used and
// the two things to do, counted live. Key 0 folds it to the goals, which is what matters in a fight.
//   const card = createLevelCard({ progress });   card.show(level) · card.update(level) · card.mark(i) · card.pass(level) · card.fold(on)
import { METALS } from '../allomancy/metals.js';
import { find } from '../progression/skill-tree.js';
import { keyName } from '../progression/progression.js';
import { css, lightened, pen, skillIcon } from './glyphs.js';

const CSS = `
/* LG15 (Gabi, 2026-12-18): baja debajo del minimapa, que ahora también está en las salas (antes: top 14px, max-height 100vh - 150px) */
.lc{position:fixed;right:14px;top:262px;width:min(336px,calc(100vw - 28px));max-height:calc(100vh - 425px);overflow:hidden;z-index:6;
  pointer-events:none;color:#e9dfcf;font:13px/1.42 system-ui,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.8);--m:#b89f73;
  background:linear-gradient(160deg,rgba(30,24,20,.88),rgba(14,11,10,.82));border:1px solid rgba(184,159,115,.55);
  box-shadow:0 0 0 1px rgba(0,0,0,.6),0 10px 30px rgba(0,0,0,.45),inset 0 0 40px rgba(0,0,0,.35);
  clip-path:polygon(12px 0,calc(100% - 12px) 0,100% 12px,100% calc(100% - 12px),calc(100% - 12px) 100%,12px 100%,0 calc(100% - 12px),0 12px)}
.lc::before{content:'';position:absolute;inset:0 0 auto;height:3px;background:linear-gradient(90deg,transparent,var(--m),transparent)}
.lc-in{display:flex;flex-direction:column;box-sizing:border-box;max-height:inherit;padding:12px 16px 11px}
.lc-in>*{flex:none}
.lc-in>.lc-more{flex:0 1 auto;min-height:0;overflow:hidden}   /* (a short window cuts the explanation, never the goals) */
.lc-place{display:flex;justify-content:space-between;gap:8px;font:11px Georgia,serif;letter-spacing:.09em;text-transform:uppercase;color:#b8a88c}
.lc-place b{font-weight:400;color:var(--m)}
.lc-way{display:flex;gap:5px;margin:8px 0 9px}
.lc-way i{flex:1;height:3px;background:rgba(233,223,207,.18)}
.lc-way i.half{background:linear-gradient(90deg,var(--m) 50%,rgba(233,223,207,.18) 50%)}
.lc-way i.full{background:var(--m)}
.lc-way i.now{box-shadow:0 0 0 1px rgba(233,223,207,.75)}
.lc-head{display:flex;gap:11px;align-items:center}
.lc-head canvas{width:50px;height:50px;flex:none}
.lc-head h3{margin:0;font:600 19px/1.15 Georgia,serif;color:#f6ecd9}
.lc-head p{margin:2px 0 0;font-size:12px;color:#b8a88c}
.lc kbd{display:inline-block;min-width:11px;padding:0 5px;margin:0 1px;text-align:center;font:600 11.5px/17px system-ui,sans-serif;color:#1a1410;text-shadow:none;
  background:linear-gradient(#eadbbd,#c5b08a);border-radius:3px;box-shadow:0 1px 0 #6a5a3f}
.lc-what{margin:9px 0}
.lc table{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.lc th{font:400 11px system-ui,sans-serif;color:#9c8d75;text-align:right;padding:0 0 3px 8px}
.lc th:first-child,.lc td:first-child{text-align:left;padding-left:0;color:#b8a88c}
.lc td{text-align:right;padding:2px 0 2px 8px;border-top:1px solid rgba(184,159,115,.16);color:#8f836f}
.lc td.on{color:#f6ecd9;font-weight:600}
.lc td.one{color:#e9dfcf}
.lc h4{margin:10px 0 4px;font:600 12px Georgia,serif;letter-spacing:.05em;color:var(--m)}
.lc ol{margin:0;padding:0;list-style:none;counter-reset:s}
.lc li{position:relative;padding:0 0 4px 19px;counter-increment:s}
.lc li::before{content:counter(s);position:absolute;left:2px;font:600 12px Georgia,serif;color:var(--m)}
.lc-goals{margin-top:9px;padding-top:8px;border-top:1px solid rgba(184,159,115,.35)}
.lc-goal{display:grid;grid-template-columns:17px 1fr auto;gap:6px;padding:3px 0;align-items:start}
.lc-goal::before{content:'';width:9px;height:9px;margin:4px 0 0 2px;border:1px solid #b8a88c;transform:rotate(45deg)}
.lc-goal.ok::before{background:var(--m);border-color:var(--m);box-shadow:0 0 9px var(--m)}
.lc-goal.ok span{color:#b8a88c}
.lc-goal b{font-weight:600;color:#f6ecd9;font-variant-numeric:tabular-nums}
.lc-goal small{display:block;font-size:11px;color:#9c8d75}
.lc-goal.hit{animation:lc-hit .7s ease-out}
@keyframes lc-hit{0%{background:rgba(232,189,98,.4)}100%{background:transparent}}
.lc-done{margin-top:6px;font:600 14px Georgia,serif;color:#f1d493}
.lc-done small{display:block;font:12px system-ui,sans-serif;color:#b8a88c}
.lc-foot{display:flex;flex-wrap:wrap;gap:3px 10px;margin-top:9px;padding-top:7px;border-top:1px solid rgba(184,159,115,.16);font-size:11.5px;color:#b8a88c}
.lc em{font-style:normal;color:#f6ecd9}
.lc-set{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;margin:9px 0 2px}
.lc-set span{display:flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap;color:#d8ccb6}
.lc-set canvas{width:20px;height:20px;flex:none}
.lc-set kbd{margin-left:auto}
.lc.fold .lc-more{display:none}
@media (max-height:800px){.lc{zoom:.86;top:305px;max-height:calc((100vh - 425px) / .86)}}   /* (LG15: con zoom, top y alto se achican: 305 × 0,86 = 262) */
@media (prefers-reduced-motion:reduce){.lc-goal.hit{animation:none}}
`;

export function createLevelCard({ progress }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.className = 'lc'; document.body.appendChild(el);
  const keyOf = (id) => {
    const i = progress.slots.indexOf(id);
    return i >= 0 ? keyName(progress.keys[i]) : id === 'steel_combat_coin' ? keyName(progress.coinKey) : null;
  };
  const cap = (k) => `<kbd>${k}</kbd>`;
  /** "{steel_shotgun}" → its name and the key it has now (only the key for `own`, the one the card is about); "{clic}" → as written. */
  const text = (t, own) => t.replace(/\(\{[^{]+?\}\)/g, '<nobr>$&</nobr>').replace(/\{(.+?)\}/g, (_, k) => { const s = find(k), key = keyOf(k); return !s ? cap(k) : k === own && key ? cap(key) : `<em>${s.name}</em>${key ? ` ${cap(key)}` : ''}`; });
  const icon = (id, size) => {
    const c = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, 2), s = find(id); c.width = c.height = size * k;
    const ctx = c.getContext('2d'); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.strokeStyle = css(METALS[s.metal].color, 0.8); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    skillIcon(pen(ctx), [size / 2, size / 2], size * 0.33, id, s.metal, lightened(METALS[s.metal].color, 0.2));
    return c;
  };
  let rows = [], shown = '';

  return {
    root: el,
    show(level) {
      const { def } = level, st = def.stations[level.station], max = level.power === 'max', skill = st.skill && find(st.skill), metal = skill?.metal ?? def.metal;
      el.style.setProperty('--m', css(lightened(METALS[metal].color, 0.25)));
      const key = st.skill && keyOf(st.skill), points = def.kind === 'build' ? Object.values(def.skills(level.power)).reduce((n, v) => n + v, 0) : 0;
      const same = (st.stats ?? []).map(([, f]) => f(1) === f(5));
      el.innerHTML = `<div class="lc-in"><div class="lc-place"><span>${def.name} <b>·</b> ${def.place}</span><span>${def.kind === 'build' ? `Nivel ${def.level(level.power)}` : max ? 'Nivel máximo' : 'Nivel mínimo'}</span></div>
        <div class="lc-way">${def.stations.map((_, i) => `<i class="${i === level.station ? 'now ' : ''}${['', 'half', 'full'][level.done(i)]}"></i>`).join('')}</div>
        <div class="lc-head"><div><h3>${skill?.name ?? st.title}</h3><p>${skill ? (key ? `Tecla ${cap(key)}` : 'Pasiva: no lleva tecla') : def.kind === 'build' ? `${points} puntos` : 'Todo el metal junto'}</p></div></div>
        <div class="lc-more"><div class="lc-set"></div><div class="lc-what">${text(st.what, st.skill)}</div>
        ${st.stats ? `<table><tr><th></th><th>Nivel 1</th><th>Nivel 5</th></tr>${st.stats.map(([name, f], i) => (same[i] ? `<tr><td>${name}</td><td class="one" colspan="2">${f(1)}</td></tr>`
    : `<tr><td>${name}</td><td class="${max ? '' : 'on'}">${f(1)}</td><td class="${max ? 'on' : ''}">${f(5)}</td></tr>`)).join('')}</table>` : ''}
        <h4>${def.kind === 'build' ? 'Cómo se juega' : 'Cómo se usa mejor'}</h4><ol>${st.how.map((h) => `<li>${text(h, st.skill)}</li>`).join('')}</ol></div>
        <div class="lc-goals"></div>
        <div class="lc-foot"><span>${cap(6)} ${cap(7)} estación</span><span>${cap(8)} reiniciar</span><span>${cap(9)} a nivel ${def.kind === 'build' ? def.level(max ? 'min' : 'max') : max ? 'mínimo' : 'máximo'}</span><span>${cap(0)} plegar</span></div></div>`;
      if (skill) el.querySelector('.lc-head').prepend(icon(st.skill, 50));
      const set = el.querySelector('.lc-set');
      if (def.kind === 'build') for (const id of def.show ?? def.slots) { const s = document.createElement('span'); s.append(icon(id, 20), find(id).name); s.insertAdjacentHTML('beforeend', cap(keyOf(id) ?? '–')); set.append(s); } else set.remove();
      const box = el.querySelector('.lc-goals');
      rows = level.goals().map((g) => {
        const r = document.createElement('div'); r.className = 'lc-goal';
        r.innerHTML = `<span><small>${g.label}</small>${g.text}</span><b></b>`;
        box.append(r); return r;
      });
      shown = '';
    },
    update(level) {
      const goals = level.goals(), now = goals.map((g) => g.have).join();
      if (now === shown) return;
      shown = now;
      goals.forEach((g, i) => { rows[i].classList.toggle('ok', g.ok); rows[i].lastChild.textContent = g.need > 1 ? `${g.have}/${g.need}` : ''; });
    },
    mark(i) { rows[i]?.classList.add('hit'); },
    pass(level) {
      const last = level.station === level.def.stations.length - 1, s = level.summary(), d = document.createElement('div');
      d.className = 'lc-done';
      d.innerHTML = `${last ? (level.def.kind === 'build' ? 'Build completa' : 'Metal completo') : 'Estación superada'}<small>${Math.round(s.time)} s · ${Math.round(s.dealt)} de daño hecho · ${Math.round(s.taken)} recibido</small>`
        + (last ? '' : `<small>${cap(7)} para la siguiente</small>`);
      el.querySelector('.lc-goals').append(d);
      const way = el.querySelectorAll('.lc-way i')[level.station]; way.className = 'now full';
    },
    fold(on) { el.classList.toggle('fold', on); },
  };
}
