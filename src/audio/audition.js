// F12: ?sonidos abre un panel para elegir las grabaciones de las monedas y escuchar los sonidos del juego (en 2D).
// Por categoría, cada grabación con ▶ (suena sola, tal cual) y "usar" (la que suena en el juego, guardada en
// localStorage); abajo, "▶ en juego": el evento completo con todas sus capas, y las pruebas de spam.
import { sfx, SAMPLES, sampleChoice, chooseSample } from './sfx.js';

const later = (s, f) => setTimeout(f, s * 1000);
const CATS = { fire: 'Disparo (la moneda)', stone: 'Contra piedra', metal: 'Contra metal', coinbody: 'Moneda en cuerpo: la moneda',
  confirm: 'Moneda en cuerpo: el impacto', guardshout: 'Alarma: el grito del soldado', whistle: 'Alarma: el silbido del Ojo y el Buscador', ricochet: 'Rebote', spearfire: 'Lanza: el zumbido al salir', spearhit: 'Lanza: impacto',
  spill: 'Lanza: monedas al impactar', lasso: 'Balanceo: lazo', swingmetal: 'Balanceo: metal', punch: 'Puño (golpe cuerpo a cuerpo)', swing: 'Puño: el aire al tirarlo' };
const GAME = [
  ['Disparo', () => sfx.play('coin_fire')],
  ['Lanza (disparo)', () => sfx.play('coin_fire', null, { power: 2 })],
  ['Lanza contra pared', () => sfx.play('coin_stone', null, { speed: 60, spear: true })],
  ['Lanza contra metal', () => sfx.play('coin_metal', null, { speed: 60, spear: true })],
  ['Lanza contra cuerpo', () => sfx.play('coin_hit', null, { speed: 60, strong: true })],
  ['Ráfaga de 40', () => {   // 40 disparos en un cuadro y sus golpes repartidos en ~0,3 s (como en el juego)
    for (let i = 0; i < 40; i++) sfx.play('coin_fire', null, { light: true });
    for (let f = 0; f < 6; f++) later(0.15 + f * 0.05, () => {
      for (let i = 0; i < 7; i++) sfx.play(i % 3 ? 'coin_stone' : 'coin_hit', null, { speed: 30 + Math.random() * 30 });
    });
  }],
  ['Piedra, despacio (15 m/s)', () => sfx.play('coin_stone', null, { speed: 15, ricochet: false })],
  ['Piedra, rápida (60 m/s)', () => sfx.play('coin_stone', null, { speed: 60, ricochet: false })],
  ['Piedra, rápida con rebote', () => sfx.play('coin_stone', null, { speed: 60, ricochet: true })],
  ['Se apoya despacio', () => sfx.play('coin_stone', null, { speed: 3, land: true })],
  ['Metal (40 m/s)', () => sfx.play('coin_metal', null, { speed: 40 })],
  ['Moneda en cuerpo, débil (15 m/s)', () => sfx.play('coin_hit', null, { speed: 15 })],
  ['Puño (aire y golpe)', () => { sfx.play('swing'); later(0.12, () => sfx.play('punch')); }],
  ['Puño crítico o remate', () => sfx.play('punch', null, { crit: true })],
  ['Puño contra la guardia', () => sfx.play('punch', null, { guarded: true })],
  ['Balanceo: engancha, viento y suelta', () => {   // un arco de 1,6 s: la velocidad sube hasta abajo del arco y baja
    sfx.play('latch');
    for (let i = 0; i <= 32; i++) later(i * 0.05, () => sfx.wind(i < 32 ? 2 + 16 * Math.sin(Math.PI * i / 32) : 0));
    later(1.6, () => sfx.play('release'));
  }],
  ['Balanceo: 3 enganches seguidos', () => { for (let i = 0; i < 3; i++) later(i * 0.25, () => sfx.play('latch')); }],
  ...[['steel', 'Acero'], ['iron', 'Hierro'], ['pewter', 'Peltre'], ['tin', 'Estaño'], ['zinc', 'Cinc'], ['brass', 'Latón'], ['copper', 'Cobre'], ['bronze', 'Bronce']]
    .map(([metal, name]) => [`Habilidad de ${name}: empieza, sale y termina`, () => ['start', 'hit', 'end'].forEach((phase, i) => later(i * 0.8, () => sfx.play('cast', null, { metal, phase })))]),
  ['Empujar', () => sfx.play('steel_push')],
  ['Tirar (hierro)', () => sfx.play('iron_pull')],
  ['Disparo ×10 en 1 s', () => { for (let i = 0; i < 10; i++) later(i * 0.1, () => sfx.play('coin_fire')); }],
  ['Empujar ×10 en 1 s', () => { for (let i = 0; i < 10; i++) later(i * 0.1, () => sfx.play('steel_push')); }],
  ['Tirar ×10 en 1 s', () => { for (let i = 0; i < 10; i++) later(i * 0.1, () => sfx.play('iron_pull')); }],
];

const BTN = 'padding:3px 7px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;border:1px solid #6b5a4a;background:#2e2520';
function button(label, onclick, title = '') {
  const b = document.createElement('button');
  b.textContent = label; b.title = title; b.style.cssText = BTN; b.onclick = onclick;   // (el primer clic crea el contexto de audio)
  return b;
}

export function createAudition() {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:40;display:grid;gap:4px;padding:10px;width:330px;max-height:calc(100vh - 24px);'
    + 'overflow:auto;background:rgba(24,19,16,.95);border:1px solid #6b5a4a;border-radius:8px;font:12px system-ui,sans-serif;color:#f0e6d8';
  box.innerHTML = '<b>Sonidos (F12)</b><small>▶ la grabación sola · "usar" la elige para el juego</small>';
  for (const [cat, title] of Object.entries(CATS)) {
    const head = document.createElement('b');
    head.textContent = title; head.style.marginTop = '6px';
    box.append(head);
    const rows = [];
    const mark = () => rows.forEach(([name, row]) => { row.style.background = name === sampleChoice(cat) ? '#5a4632' : ''; });
    for (const [name, desc] of Object.entries(SAMPLES[cat].opts)) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;align-items:center;padding:1px 3px;border-radius:4px';
      const text = document.createElement('span');
      text.textContent = `${name}: ${desc}`; text.style.flex = '1';
      row.append(button('▶', () => sfx.preview(cat, name), 'la grabación sola'), text,
        button('usar', () => { chooseSample(cat, name); mark(); }, 'que suene esta en el juego'));
      rows.push([name, row]);
      box.append(row);
    }
    mark();
  }
  const head = document.createElement('b');
  head.textContent = '▶ en juego (todas las capas)'; head.style.marginTop = '6px';
  box.append(head);
  for (const [label, play] of GAME) { const b = button(label, play); b.style.textAlign = 'left'; box.append(b); }
  document.body.append(box);
  return box;
}
