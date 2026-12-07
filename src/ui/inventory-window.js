// Inventario (tecla I, L20), migrado de Godot (inventory_window.gd) pero solo con frascos y oro: el resto del equipo
// llega más adelante. Izquierda, lo puesto (la ranura de los frascos, con sus cargas); centro, la mochila (los otros
// frascos, si los tenés); derecha, el detalle del elegido con el botón para equiparlo; abajo, el oro (las monedas del
// monedero) y el resumen. Mientras está abierto el juego sigue, pero el ratón y las teclas son de la ventana. I o Esc
// la cierran.
// G10: la capa de bruma (skin.wearCloak) tiene su ranura en el equipo; quitada, queda en la mochila.
//   const inv = createInventoryWindow({ vials, coins, slots, skin, canvas });   inv.toggle()
import { VIAL_ITEMS } from '../character/vials.js';
import { css } from './glyphs.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
.inv{position:fixed;inset:0;z-index:30;display:none;background:rgba(4,5,8,.6);font:14px system-ui,sans-serif;color:#dfe3ea}
.inv.open{display:flex}.inv *{box-sizing:border-box}
.inv-win{margin:auto;width:min(880px,94vw);display:flex;flex-direction:column;gap:12px;padding:16px 18px;
  background:rgba(9,10,14,.98);border:1px solid rgba(115,184,255,.4);border-radius:8px}
.inv-title{font-size:26px;color:#73b8ff}.inv-dim{color:#9a9eab}.inv-good{color:#80e68c}
.inv-body{display:flex;gap:14px;min-height:260px}
.inv-box{background:#0e1016;border:1px solid #2a2e3a;border-radius:6px;padding:12px;display:flex;flex-direction:column;gap:8px}
.inv-tile{display:flex;gap:10px;align-items:center;padding:6px;border:1px solid #2a2e3a;border-radius:6px;cursor:pointer;background:#12141b}
.inv-tile.sel{border-color:#73b8ff}.inv-tile:hover{background:#181b24}
.inv-ico{width:34px;height:34px;border-radius:5px;flex:none;display:grid;place-items:center;font-size:18px}
.inv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;align-content:start}
.inv-empty{height:48px;border:1px dashed #262a35;border-radius:6px}
.inv button{font:inherit;color:#dfe3ea;background:#1b1e27;border:1px solid #3a3f4d;border-radius:4px;padding:5px 12px;cursor:pointer}
.inv button:hover:not(:disabled){border-color:#73b8ff}.inv button:disabled{opacity:.35;cursor:default}
.inv-gold{display:flex;align-items:center;gap:10px;font-size:16px;color:#f1cf6a}
`;
const BAG_TILES = 12;
const CLOAK = 'capa';
const CLOAK_ITEM = { name: 'Capa de bruma', desc: 'Tiras de lana gris que flamean con el viento. Se ve con Vin (V).' };

export function createInventoryWindow({ vials, coins, slots = null, skin = null, canvas = null }) {
  if (!document.getElementById('inv-css')) {
    const st = document.createElement('style'); st.id = 'inv-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'inv';
  root.innerHTML = `<div class="inv-win" role="dialog" aria-label="Inventario">
    <div style="display:flex;align-items:center;gap:14px"><span class="inv-title">Inventario</span><span style="flex:1"></span><span class="inv-dim">I · Esc  cerrar</span></div>
    <div class="inv-body">
      <div class="inv-box" style="width:250px"><div class="inv-dim">EQUIPO</div><div class="inv-eq"></div></div>
      <div class="inv-box" style="flex:1"><div class="inv-dim">MOCHILA</div><div class="inv-grid"></div></div>
      <div class="inv-box inv-detail" style="width:260px"></div>
    </div>
    <div class="inv-gold"></div><div class="inv-sum inv-dim"></div></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  /** Frascos que tenés guardados (además de los puestos). */
  const bag = [];
  let selected = vials.kind;

  const icon = (id) => id === CLOAK ? '<span class="inv-ico" style="background:#2a2d35;border:1px solid #6b7180">🧥</span>'
    : `<span class="inv-ico" style="background:${css(VIAL_ITEMS[id].color, 0.25)};border:1px solid ${css(VIAL_ITEMS[id].color, 0.7)}">🧪</span>`;
  const nameOf = (id) => (id === CLOAK ? CLOAK_ITEM : VIAL_ITEMS[id]).name;
  function tile(id, extra = '') {
    return `<div class="inv-tile${id === selected ? ' sel' : ''}" data-id="${id}">${icon(id)}<div><div>${esc(nameOf(id))}</div>${extra}</div></div>`;
  }
  const cloakBag = () => (skin && !skin.cloak ? [CLOAK] : []);
  function refresh() {
    if (!root.classList.contains('open')) return;
    $('.inv-eq').innerHTML = `<div class="inv-dim" style="font-size:12px">Frascos</div>`
      + (vials.kind ? tile(vials.kind, `<div class="inv-good" style="font-size:12px">${vials.charges}/${vials.max} llenos</div>`) : '<div class="inv-empty"></div>')
      + (skin ? '<div class="inv-dim" style="font-size:12px">Capa</div>' + (skin.cloak ? tile(CLOAK) : '<div class="inv-empty"></div>') : '');
    const items = [...bag, ...cloakBag()];
    $('.inv-grid').innerHTML = items.map((id) => tile(id)).join('') + '<div class="inv-empty"></div>'.repeat(Math.max(BAG_TILES - items.length, 0));
    const it = VIAL_ITEMS[selected], d = $('.inv-detail');
    if (selected === CLOAK && skin) {
      d.innerHTML = `<div style="font-size:19px;color:#73b8ff">${esc(CLOAK_ITEM.name)}</div><div>${esc(CLOAK_ITEM.desc)}</div>
        <div class="inv-good">Sin metal.</div><span style="flex:1"></span>
        <button data-act="cloak">${skin.cloak ? 'Quitar' : 'Equipar'}</button>`;
    } else if (!it) { d.innerHTML = '<div class="inv-dim">Elegí un objeto.</div>'; }
    else {
      const worn = selected === vials.kind;
      d.innerHTML = `<div style="font-size:19px;color:#73b8ff">${esc(it.name)}</div><div>${esc(it.desc)}</div>
        <div>Frascos ${it.charges}<br>Metal por frasco ${it.refill}</div>
        ${it.metal ? '<div style="color:#ffb35a">Tiene metal.</div>' : '<div class="inv-good">Sin metal.</div>'}
        <span style="flex:1"></span>
        <button data-act="${worn ? 'remove' : 'equip'}">${worn ? 'Quitar' : 'Equipar'}</button>`;
    }
    $('.inv-gold').innerHTML = `<span style="font-size:20px">🪙</span><span style="flex:1">Oro</span><b>${coins ? coins.held : 0}</b>`;
    $('.inv-sum').textContent = `Frascos ${vials.charges}/${vials.max}  ·  T bebe uno: recupera ${vials.refill} de cada metal (menos el atium).`;
  }

  root.addEventListener('click', (e) => {
    if (e.target === root) return toggle(false);
    const t = e.target.closest('[data-id],[data-act]');
    if (!t) return;
    if (t.dataset.id) selected = t.dataset.id;
    else if (t.dataset.act === 'cloak') skin.wearCloak(!skin.cloak);
    else if (t.dataset.act === 'equip') {
      const i = bag.indexOf(selected);
      if (i >= 0) bag.splice(i, 1);
      if (vials.kind) bag.push(vials.kind);
      vials.equip(selected);
    } else if (t.dataset.act === 'remove') { bag.push(vials.kind); vials.equip(''); }
    refresh();
  });
  addEventListener('keydown', (e) => {
    const open = root.classList.contains('open');
    if (e.code === 'KeyI' && !e.ctrlKey && !e.repeat && !document.querySelector('.wp.open,.sk.open')) { e.preventDefault(); return toggle(!open); }
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); toggle(false); }
  }, true);

  function toggle(open = !root.classList.contains('open')) {
    root.classList.toggle('open', open);
    if (slots) slots.blocked = open;
    if (open) { slots?.releaseAll(); document.exitPointerLock?.(); selected = vials.kind || bag[0] || ''; refresh(); }
    else canvas?.requestPointerLock?.()?.catch?.(() => {});
  }
  return { root, bag, toggle, refresh, get open() { return root.classList.contains('open'); } };
}
