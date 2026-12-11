// Frame strips of a soldier taking blows (F29), seen from his side, to review each reaction frame by frame. He faces
// +z and stands still (he "lost" the player); each scene hits him from one side or dazes him.
//   npm run build && node tools/npc-sheet.mjs [regex]   (writes out/sheets/npc-<name>.png)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const OPEN = [-10, 74];
/** name: { push: [x, z] (m/s, where the blow shoves him), damage, crit, parry, every, count, front (camera ahead) } */
const SCENES = {
  front: { push: [0, -4.5], damage: 8, every: 3, count: 10 },
  back: { push: [0, 4.5], damage: 8, every: 3, count: 10 },
  side: { push: [4.5, 0], damage: 8, every: 3, count: 10, front: true },
  finisher: { push: [0, -10], damage: 13.6, every: 4, count: 15 },
  critBack: { push: [0, 6], damage: 16, crit: true, every: 4, count: 15 },
  parry: { parry: true, every: 6, count: 15, front: true },
  parrySide: { parry: true, every: 6, count: 15 },
  critSide: { push: [-6, 0], damage: 16, crit: true, every: 4, count: 15, front: true },
  ...Object.fromEntries(['enardecido', 'aplacado', 'desalentado', 'huyendo', 'domado', 'perdido', 'desarmado', 'rendido', 'dormido', 'controlado']
    .map((m) => [m, { mood: m, every: 12, count: 10, front: m !== 'rendido' && m !== 'dormido' }])),
  guardiaRota: { mood: 'guardiaRota', every: 8, count: 15, front: true },
  shout: { shout: true, every: 6, count: 10, front: true },
  koFront: { push: [0, -6], damage: 999, every: 8, count: 15 },
  koBack: { push: [0, 6], damage: 999, every: 8, count: 15 },
  ...Object.fromEntries(['thrust', 'sweep', 'lunge', 'backstep'].map((k) => [`atk-${k}`, { strike: k, every: 5, count: 20 }])),
  'atk-punch': { strike: 'thrust', unarmed: true, every: 5, count: 20 },
  circle: { circle: 1.4, every: 6, count: 20, front: true },
  backpedal: { circle: 0.01, back: true, every: 6, count: 15 },
  block: { block: true, push: [0, -4.5], damage: 8, every: 3, count: 10 },
  // LF2: el koloss (2,9 m; la cámara más lejos): sus dos ataques, el paso, un golpe y la caída
  'k-smash': { k: true, strike: 'smash', every: 6, count: 25 },
  'k-slam': { k: true, strike: 'slam', every: 7, count: 25 },
  'k-smash-f': { k: true, strike: 'smash', every: 6, count: 25, front: true },
  'k-slam-f': { k: true, strike: 'slam', every: 7, count: 25, front: true },
  'k-walk': { k: true, walk: 1.4, every: 8, count: 15 },
  'k-run': { k: true, walk: 3.6, every: 4, count: 15 },
  'k-hit': { k: true, push: [0, -4.5], damage: 8, every: 3, count: 10 },
  'k-heavyhit': { k: true, push: [0, -10], damage: 13.6, every: 4, count: 15 },
  'k-ko': { k: true, push: [0, -6], damage: 9999, every: 8, count: 15 },
};

const lab = await openLab({ width: 400, height: 400 });
const only = new RegExp(process.argv[2] ?? '.');
try {
  for (const [name, scene] of Object.entries(SCENES)) {
    if (!only.test(name)) continue;
    const page = await lab.open(`?q=low&capture&debug&${scene.k ? 'koloss=1&tamano=2.9' : 'soldados=1'}&en=${OPEN}`);
    await page.addStyleTag({ content: 'body > :not(canvas), body > canvas ~ canvas, canvas:not(body > canvas) { display: none !important }' });
    await page.evaluate(async ({ s, at, cam1 }) => {
      const { player: p, soldiers, kolosses, terrain } = window.game, S = (s.k ? kolosses : soldiers)[0], step = (n) => window.lab.step(1 / 60, n);
      const [x, z] = at;
      // (to block he has to be facing the player in a fight: the player 2 m ahead of him, and his coin toss rigged)
      const px = s.block || s.strike || s.circle ? x : s.k ? x : x + 60, pz = s.block || s.circle ? z + 2.5 : s.strike ? z + (s.strike === 'lunge' ? 3.6 : s.k ? 3 : 1.8) : s.k ? z + (s.walk > 3 ? 40 : 80) : z;
      p.ctl.position.set(px, terrain.heightAt(px, pz), pz); p.ctl.velocity.set(0, 0, 0); p.drive = { x: 0, y: 0 };
      S.revive(); S.position.set(x, terrain.heightAt(x, z), z); S.velocity.set(0, 0, 0); S.heading.set(0, 0, 1);
      if (!s.k && !s.block && !s.mood && !s.strike && !s.circle) S.loseTrack(1e6);
      const base = p.view.bind(p);
      p.view = (cam, dt) => {
        base(cam, dt);
        const b = S.position;
        const k = s.k ? cam1 : 1, hd = S.heading;   // (el koloss: más lejos y, andando, de costado a donde mira)
        if (s.front) cam.position.set(b.x + 0.6 * k, b.y + 1.5 * k, b.z + 3.4 * k);
        else if (s.walk) cam.position.set(b.x + hd.z * 3.4 * k, b.y + 1.2 * k, b.z - hd.x * 3.4 * k);
        else cam.position.set(b.x + 3.4 * k, b.y + 1.2 * k, b.z);
        cam.lookAt(b.x, b.y + 0.9 * k, b.z);
      };
      await step(s.walk ? 240 : 40);   // (el koloss que anda: hasta que sale a patrullar)
      if (s.walk > 3) S.alert();
      if (s.circle) { S.circleTest = s.circle; if (s.back) p.ctl.position.set(x, p.ctl.position.y, z + 1.2); }
      else if (s.strike) { S.onHit = null; if (s.unarmed) S.disarm(60); S.strike(s.strike); }
      else if (s.mood) window.game.poner(s.mood, 60);
      else if (s.shout) S.react('shout', 1);
      else if (s.parry) S.stun(1.5, S.position.clone().setZ(S.position.z + 1.5));
      else if (s.push) {
        if (s.block) Math.random = () => 0;
        S.takeHit(S.position.clone().set(s.push[0], 0, s.push[1]), s.damage, 'player', 'melee');
        if (s.crit) S.stun(0, p.ctl.position);
      }
    }, { s: scene, at: OPEN, cam1: Number(process.argv[3] ?? 1.75) });
    const frames = [];
    for (let i = 0; i < scene.count; i++) {
      if (i) await page.evaluate((n) => window.lab.step(1 / 60, n), scene.every);
      frames.push((await page.screenshot()).toString('base64'));
    }
    await page.setViewportSize({ width: 1500, height: 300 * Math.ceil(frames.length / 5) });
    await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,300px);background:#222;font:12px sans-serif">${frames
      .map((f, i) => `<figure style="margin:0;position:relative"><img width="300" src="data:image/png;base64,${f}"><figcaption style="position:absolute;left:4px;top:4px;color:#fff;background:#000a;padding:1px 4px">${i * scene.every}</figcaption></figure>`).join('')}</body>`);
    writeFileSync(fileURLToPath(new URL(`npc-${name}.png`, outDir('sheets'))), await page.screenshot());
    console.log(`npc-${name}: ${frames.length} cuadros`, scene.k && scene.walk ? await page.evaluate(() => window.game.kolosses[0].velocity.length().toFixed(2) + ' m/s') : '');
    await page.close();
  }
  if (lab.errors.length) console.log('errores', lab.errors.slice(0, 5));
} finally { await lab.close(); }
