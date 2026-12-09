// L60: pasa el plano de Luthadel del atlas (https://www.mistbornatlas.com, mapa "Luthadel": px de luthadel.jpg, 1482x1200) a
// metros del juego: origen (0, 0) en la Plaza de la Fuente (la Plaza Central de hoy), 0,75 m por px, el norte (-z) arriba.
// Escribe el esquema (lo nuevo sobre la muralla y el río de hoy) y saca las coordenadas:
//   node tools/luthadel-plan.mjs docs/mundo/luthadel.svg
import { writeFileSync } from 'node:fs';
import { WALL as OLD_WALL, RIVER as OLD_RIVER } from '../src/world/ground.js';
const O = [605, 460], K = 0.75, m = ([x, y]) => [Math.round((x - O[0]) * K), Math.round((y - O[1]) * K)];
const wall = [[100,280],[125,240],[190,195],[250,170],[342,230],[370,215],[410,185],[480,175],[540,160],[610,145],[680,150],[700,165],[780,230],[860,255],[960,255],[978,245],[1020,230],[1080,240],[1160,240],[1240,270],[1310,320],[1350,345],[1390,400],[1405,480],[1405,560],[1380,620],[1355,700],[1350,860],[1300,890],[1350,970],[1260,1000],[1225,990],[1140,950],[1060,945],[1000,960],[960,990],[892,1000],[800,1030],[680,1030],[580,1025],[465,1020],[410,990],[340,920],[310,850],[290,800],[190,720],[120,670],[90,630],[90,520],[85,400]];
const river = [[670,0],[670,80],[680,180],[760,260],[780,330],[780,400],[740,480],[750,580],[800,660],[880,720],[960,760],[1020,800],[1030,860],[1020,940],[1000,1040],[980,1200]];
const gates = [['Puerta del Acero',342,230],['Puerta del Estaño',978,245],['Puerta del Peltre',1350,345],['Puerta del Cinc',1380,620],['Puerta del Latón',1225,990],['Puerta del Cobre',892,1000],['Puerta del Bronce',465,1020],['Puerta del Hierro',90,520]];
const districts = [['Ashwarrens',125,295],['Aspen Row',180,328],['The Twists',320,385],['Distrito de los Hoteles',270,510],['Puerta Vieja',455,670],['Distrito Comercial',560,850],['The Cracks',870,895],['Sootwarrens',1100,285],['Blockstreet',1305,495],['Distrito Industrial',1205,690],['Southbridge',1110,825],['Brassgate',1240,938]];
const places = [['Kredik Shaw',978,595],['Plaza de la Fuente',605,460],['Tienda de Clubs',545,495],['Torreón Venture',1030,380],['Torreón Hasting',615,605],['Torreón Lekal',1148,415],['Torreón Erikeller',795,760],['Cantón de la Ortodoxia',1002,575],['Cantón de la Inquisición',950,635],['Cantón de los Recursos',998,670],['Cantón de las Finanzas',675,740],['Guarnición de Luthadel',325,265],['Escondite de Camon',360,402],['Plaza Ahlstrom',1100,338],['Cruce Quince',680,778],['Puente de la Muralla Vieja',735,350],['Puente del Sur',1040,810],['Canal del Lord',840,505],['Muelles',990,920],['Mercado skaa',650,1025],['Casa del Rito',860,880],['Calle Kenton',560,350]];
// Las 6 grandes casas que el plano no ubica: lugar propuesto (en px del plano, como el resto)
const keepsProposed = [['Torreón Elariel',872,448],['Torreón Tekiel',405,580],['Torreón Erikell',1232,515],['Torreón Haught',205,495],['Torreón Urbain',1112,725],['Torreón Buvidas',498,900]];
const roads = [[[978,595],[978,425],[978,245]],[[978,595],[800,520],[605,460],[342,230]],[[605,460],[300,500],[90,520]],[[978,425],[735,350],[560,350],[605,460]],[[605,460],[680,778],[465,1020]],[[978,595],[1100,500],[1350,345]],[[978,595],[1175,635],[1380,620]],[[978,595],[1150,750],[1225,990]],[[978,595],[1040,810],[892,1000]],[[680,778],[900,700],[978,595]]];
const out = { wall: wall.map(m), river: river.map(m), gates: gates.map(([n,...p]) => [n, ...m(p)]), districts: districts.map(([n,...p]) => [n, ...m(p)]), places: places.map(([n,...p]) => [n, ...m(p)]), proposed: keepsProposed.map(([n,...p]) => [n, ...m(p)]), roads: roads.map((r) => r.map(m)) };
console.log(JSON.stringify(out));
// el esquema: lo nuevo encima de lo de hoy (gris)
const xs = out.wall.map((p) => p[0]).concat(OLD_WALL.map((p) => p[0])), zs = out.wall.map((p) => p[1]).concat(OLD_WALL.map((p) => p[1]));
const x0 = Math.min(...xs) - 120, z0 = Math.min(...zs) - 60, W = Math.max(...xs) + 120 - x0, H = Math.max(...zs) + 140 - z0;
const pts = (a) => a.map(([x, z]) => `${x},${z}`).join(' ');
const dot = (c, r) => ([n, x, z]) => `<circle cx="${x}" cy="${z}" r="${r}" fill="${c}"/><text x="${x + 8}" y="${z + 4}" fill="${c}" font-size="13">${n}</text>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${W} ${H}" width="${W}" height="${H}" font-family="sans-serif">
<rect x="${x0}" y="${z0}" width="${W}" height="${H}" fill="#e9dfc8"/>
<polygon points="${pts(OLD_WALL)}" fill="none" stroke="#999" stroke-width="3" stroke-dasharray="10 6"/>
<polyline points="${pts(OLD_RIVER)}" fill="none" stroke="#bbb" stroke-width="20" opacity=".6"/>
<polygon points="${pts(out.wall)}" fill="#3a3330" stroke="#111" stroke-width="5"/>
<polyline points="${pts(out.river)}" fill="none" stroke="#9fb9c9" stroke-width="30"/>
${out.roads.map((r) => `<polyline points="${pts(r)}" fill="none" stroke="#e8dcc0" stroke-width="7"/>`).join('')}
${out.districts.map(([n, x, z]) => `<text x="${x}" y="${z}" fill="#e88" font-size="15" font-weight="700" text-anchor="middle">${n}</text>`).join('')}
${out.places.map(dot('#9fd', 4)).join('')}
${out.proposed.map(dot('#fc6', 4)).join('')}
${out.gates.map(dot('#c33', 7)).join('')}
<line x1="${x0 + 20}" y1="${z0 + H - 30}" x2="${x0 + 220}" y2="${z0 + H - 30}" stroke="#000" stroke-width="4"/><text x="${x0 + 20}" y="${z0 + H - 40}" font-size="14">200 m · norte arriba · origen (0, 0) en la Plaza de la Fuente · gris punteado: la muralla y el río de hoy · amarillo: lugar propuesto (no está en el plano)</text>
</svg>`;
writeFileSync(process.argv[2], svg);
