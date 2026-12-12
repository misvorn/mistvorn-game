// El marco del blanco (Gabi, provisional): cuando apuntás o fijás a alguien para pegarle, arriba al centro, debajo de la
// brújula, aparecen su nombre, su barra de vida y sus estados (los de npc.js, aturdido, la Marca del cazador, las cargas
// de cinc…), como íconos cuadrados chicos de la habilidad que los puso, tipo debuff (Gabi, 2026-12-12), sin nombre: al
// pasar el mouse, un cartel con cuál es y qué hace; las cargas en la esquina. Fijado (lock-on), el borde se pone rojo como las esquinas de la mira.
//   const frame = createTargetFrame({ aim, extra: (npc) => [[skillId, nombre, cargas?, qué hace?], ...] });   cada cuadro: frame.update(dt)
import { STATE_LABELS } from '../character/npc.js';
import { pen, skillIcon, css as rgba } from './glyphs.js';
import { METALS } from '../allomancy/metals.js';

/** La habilidad que pone cada estado (de ahí sale el ícono). */
const STATE_SKILL = { asleep: 'brass_calm', surrendered: 'brass_yield', tamed: 'brass_calm', panicked: 'brass_dishearten', lost: 'copper_vanish',
  rioted: 'zinc_provoke', soothed: 'brass_calm', disheartened: 'brass_dishearten', greedy: 'steel_combat_coin', lured: 'copper_decoy',
  controlled: 'zinc_discord', raging: 'zinc_rally', disarmed: 'iron_snatch', stunned: 'pewter_charge' };
/** Qué hace cada estado (el cartel al pasar el mouse). Provisional: a confirmar con Lucho, que tiene la lógica. */
const STATE_INFO = { asleep: 'No se mueve hasta que lo golpeen o se le pase', surrendered: 'Dejó de pelear', tamed: 'No te ataca',
  panicked: 'Huye de vos', lost: 'No sabe dónde estás', rioted: 'Te viene a buscar y recibe más daño', soothed: 'Pelea con menos ganas',
  disheartened: 'Pega más débil', greedy: 'Va detrás de las monedas', lured: 'Fue a ver qué pasó', controlled: 'Pelea de tu lado',
  raging: 'Pega más fuerte', disarmed: 'Sin arma', stunned: 'No puede hacer nada por un momento' };

const CSS = `
.tf{position:fixed;left:50%;top:50px;transform:translateX(-50%);width:300px;pointer-events:none;z-index:4;
  font:600 12px Georgia,'Times New Roman',serif;color:#efe4cf;text-shadow:0 0 3px #000;transition:opacity .15s;opacity:0}
.tf-name{display:flex;justify-content:space-between;align-items:baseline;margin:0 2px 3px;letter-spacing:.04em}
.tf-name small{font-size:11px;color:#c9b99a}
.tf-bar{position:relative;height:7px;border-radius:2px;background:rgba(14,11,9,.78);box-shadow:0 0 0 1px rgba(201,168,110,.55),0 0 8px rgba(0,0,0,.6);overflow:hidden}
.tf.locked .tf-bar{box-shadow:0 0 0 1px #f2573f,0 0 8px rgba(242,87,63,.45)}
.tf-bar i{position:absolute;left:0;top:0;bottom:0}
.tf-lag{background:rgba(240,200,140,.55)}
.tf-hp{background:linear-gradient(#c8452f,#8e2a1c)}
.tf-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin-top:5px}
.tf-chips > div{position:relative;pointer-events:auto}
.tf-chips canvas{display:block;width:20px;height:20px;border-radius:2px;background:linear-gradient(rgba(36,28,20,.92),rgba(14,11,9,.92));box-shadow:0 0 0 1px var(--c),0 0 6px rgba(0,0,0,.7)}
.tf-chips b{position:absolute;right:-3px;bottom:-4px;font:700 10px system-ui,sans-serif;color:#fff;text-shadow:0 0 2px #000,0 0 3px #000}
/* (Gabi, 2026-12-12) el cartel al pasar el mouse, como los que salen sobre el personaje: el nombre y, en su color, qué hace */
.tf-tip{position:absolute;left:50%;top:26px;transform:translateX(-50%);white-space:nowrap;padding:3px 8px;border-radius:3px;font-size:12px;
  background:rgba(14,11,9,.9);box-shadow:0 0 0 1px var(--c),0 0 8px rgba(0,0,0,.7);display:none}
.tf-tip b{position:static;font:600 12px Georgia,'Times New Roman',serif;color:var(--c)}
.tf-chips > div:hover .tf-tip{display:block}`;
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

export function createTargetFrame({ aim, extra = () => [] }) {
  if (typeof document === 'undefined') return { update() {} };
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.append(css);
  const el = document.createElement('div');
  el.className = 'tf';
  el.innerHTML = '<div class="tf-name"><span></span><small></small></div><div class="tf-bar"><i class="tf-lag"></i><i class="tf-hp"></i></div><div class="tf-chips"></div>';
  document.body.append(el);
  const [name, count] = el.querySelectorAll('.tf-name > *'), lag = el.querySelector('.tf-lag'), hp = el.querySelector('.tf-hp'), chips = el.querySelector('.tf-chips');
  let who = null, trail = 1, shownChips = '';
  return {
    update(dt = 1 / 60) {
      const npc = aim.target && !aim.target.down ? aim.target : null;
      el.style.opacity = npc ? '1' : '0';
      if (!npc) { who = null; return; }
      const k = Math.max(npc.health ?? 0, 0) / Math.max(npc.maxHealth ?? 1, 1);
      if (npc !== who) { who = npc; trail = k; name.textContent = cap(npc.item?.label?.split(' · ')[0] ?? npc.kind ?? 'Enemigo'); }
      trail = Math.max(k, trail - dt * 0.6);   // (lo que perdió se va vaciando detrás)
      hp.style.width = `${k * 100}%`; lag.style.width = `${trail * 100}%`;
      count.textContent = `${Math.ceil(npc.health ?? 0)} / ${npc.maxHealth ?? '?'}`;
      el.classList.toggle('locked', !!aim.locked);
      const list = [...STATE_LABELS.filter(([key]) => npc[key]).map(([key, text]) => [STATE_SKILL[key], text, 0, STATE_INFO[key]]), ...(npc.stunned ? [[STATE_SKILL.stunned, 'Aturdido', 0, STATE_INFO.stunned]] : []), ...extra(npc)];
      const key = list.map(([id, t, n]) => `${id}${t}${n ?? ''}`).join('|');
      if (key !== shownChips) {
        shownChips = key;
        chips.replaceChildren(...list.map(([skill, text, stacks, what]) => {
          const box = document.createElement('div'), icon = document.createElement('canvas'), tip = document.createElement('div'), does = document.createElement('b');
          const metal = skill?.split('_')[0], col = METALS[metal]?.color ?? [0.85, 0.8, 0.7];
          box.style.setProperty('--c', rgba(col));
          icon.width = icon.height = 52;
          if (skill) skillIcon(pen(icon.getContext('2d')), [26, 26], 20, skill, metal, col);
          tip.className = 'tf-tip';
          tip.textContent = what ? `${text} · ` : text;
          if (what) { does.textContent = what; tip.append(does); }
          box.append(icon, tip);
          if (stacks) { const b = document.createElement('b'); b.textContent = stacks; box.append(b); }
          return box;
        }));
      }
    },
  };
}
