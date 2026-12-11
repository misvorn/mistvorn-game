// Frame strips of Vin actually playing in the game, seen from her side, to review each movement frame by frame.
// (cloak-sheet.mjs does the same for the cloak.)
//   npm run build && node tools/move-sheet.mjs [regex]   (writes out/sheets/<name>.png)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const fwd = { x: 0, y: 1 }, sprint = { x: 0, y: 1, sprint: true }, still = { x: 0, y: 0 };
const OPEN = [-10, 74];
/** name: { sala, up (metres above the open ground), at, before: [[input, frames]], launch, input, every, count, far } */
const SCENES = {
  stop: { before: [[sprint, 70]], input: still, every: 4, count: 15 },
  turn: { before: [[sprint, 70]], input: { x: 0, y: -1, sprint: true }, every: 4, count: 15 },
  roll: { before: [[fwd, 40]], input: { ...fwd, roll: true }, every: 4, count: 15 },
  slide: { before: [[sprint, 40]], input: { ...sprint, crouch: true }, every: 4, count: 15 },
  jump: { before: [[fwd, 40]], input: { ...fwd, jump: true }, every: 5, count: 15 },
  hardland: { up: 7, input: still, every: 4, count: 15, impact: true },
  hurt: { up: 28, input: still, every: 10, count: 20, impact: true, far: 4.5 },
  flight: { before: [[still, 20]], launch: [0, 15, -14], input: still, every: 8, count: 15, far: 5 },
  hang: { sala: 'parkour', at: [18, 0.05, 2], before: [[sprint, 62]], input: fwd, every: 5, count: 15 },
  throw: { before: [[still, 40]], gesture: 'throw', input: still, every: 2, count: 10, far: 2.2 },
  push: { before: [[fwd, 40]], gesture: 'push', input: fwd, every: 4, count: 10 },
  swing: { up: 6, rope: [0, 9, -7], input: fwd, every: 8, count: 15, far: 7 },
  crash: { sala: 'parkour', at: [18, 0.05, 2], launch: [0, 3, -26], input: still, every: 4, count: 15 },
  vault: { at: [-4, 0, 41], before: [[sprint, 20]], input: sprint, every: 2, count: 15 },
  vaultFront: { at: [-4, 0, 41], before: [[sprint, 20]], input: sprint, every: 2, count: 15, front: true },
  mantle: { at: [-9, 0, 33], before: [[sprint, 20]], input: sprint, every: 4, count: 15 },
  start: { before: [[still, 40]], input: sprint, every: 3, count: 10 },
  // a wall too tall to climb: a few steps up it and she slides off
  scramble: { sala: 'parkour', at: [7, 0.05, -17], before: [[sprint, 38]], input: sprint, every: 4, count: 20 },
  drink: { drink: true, input: still, every: 4, count: 20, front: true, near: true },
  flinch: { hurt: true, input: still, every: 3, count: 10, front: true, far: 2.6 },
  die: { die: true, input: still, every: 10, count: 25 },
  fallDie: { fallDie: true, input: still, every: 8, count: 25 },
  punch: { punch: true, input: still, every: 4, count: 20, far: 2.4 },
  punchFront: { punch: true, input: still, every: 4, count: 20, front: true },
  punchRun: { punch: true, input: { x: 0, y: 1, sprint: true }, every: 4, count: 32 },
  hurtFall: { drop: 26, input: still, every: 8, count: 30, far: 4 },
  coinJump: { coinJump: true, input: still, every: 4, count: 20, far: 4 },
  swim: { water: true, input: fwd, every: 6, count: 10 },
  // F21-F24: waiting on a ledge, running out of ledge, a drop at her toes, blows from each side, powers over parkour
  hangWait: { sala: 'parkour', at: [18, 0.05, 2], before: [[sprint, 62], [fwd, 10], [still, 40]], input: still, every: 36, count: 15, behind: true },
  ledgeEnd: { sala: 'parkour', at: [23.6, 0.05, 2], before: [[sprint, 62], [fwd, 10], [still, 40]], input: { x: 1, y: 0 }, every: 12, count: 15, behind: true },
  edge: { sala: 'parkour', at: [7, 1.85, -0.55], before: [[{ ...fwd, walk: true }, 24], [still, 40]], input: still, every: 10, count: 10 },
  hitFront: { blow: [0, 5], input: still, every: 3, count: 10, far: 2.6 },
  hitBack: { blow: [0, -5], input: still, every: 3, count: 10, far: 2.6 },
  hitSide: { blow: [5, 0], input: still, every: 3, count: 10, front: true, far: 2.6 },
  hangPush: { sala: 'parkour', at: [18, 0.05, 2], before: [[sprint, 62], [fwd, 10], [still, 40]], gesture: 'push', input: still, every: 4, count: 10, behind: true },
  hangSkill: { sala: 'parkour', at: [18, 0.05, 2], before: [[sprint, 62], [fwd, 10], [still, 40]], skill: 'steel_coin_shield', input: still, every: 6, count: 10, behind: true },
  rollPush: { before: [[fwd, 40]], gesture: 'push', input: { ...fwd, roll: true }, every: 4, count: 10 },
  alert: { punch: true, input: still, every: 20, count: 15, far: 2.6, front: true },
  longFall: { drop: 30, input: still, every: 3, count: 10 },
};

const lab = await openLab({ width: 400, height: 400 });
const only = new RegExp(process.argv[2] ?? '.');
try {
  for (const [name, scene] of Object.entries(SCENES)) {
    if (!only.test(name)) continue;
    const page = await lab.open(`?q=low&capture&debug&skin=vin${process.argv[3] === 'capa' ? '&capa' : ''}${scene.sala ? `&sala=${scene.sala}` : `&en=${OPEN}`}`);
    await page.waitForFunction(() => window.game.player.skin.ready);
    await page.addStyleTag({ content: 'body > :not(canvas), body > canvas ~ canvas, canvas:not(body > canvas) { display: none !important }' });
    const found = await page.evaluate(async (s) => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.look.set(0, 0, 0);
      const base = p.view.bind(p);
      p.view = (cam, dt) => {
        base(cam, dt);
        const b = p.ctl.position;
        if (s.near) { cam.position.set(b.x + 0.55, b.y + 1.5, b.z + 1.25); cam.lookAt(b.x, b.y + 1.3, b.z); return; }
        if (s.behind) { cam.position.set(b.x + 1.2, b.y + 1.9, b.z + 3); cam.lookAt(b.x, b.y + 1.1, b.z); return; }
        if (s.front) cam.position.set(b.x, b.y + 1.6, b.z - 3.4); else cam.position.set(b.x + (s.far ?? 3.2), b.y + 1.2, b.z);
        cam.lookAt(b.x, b.y + 0.85, b.z);
      };
      p.drive = { x: 0, y: 0 };
      if (s.at) { p.ctl.position.set(...s.at); if (!s.sala) p.ctl.position.y = p.ctl.groundAt(s.at[0], s.at[2]); p.ctl.velocity.set(0, 0, 0); }
      await step(10);
      if (s.up) { p.ctl.position.y += s.up; p.ctl.velocity.set(0, 0, 0); await step(1); }
      if (s.water) {
        let ok = false;
        for (let x = -160; x <= 160 && !ok; x += 10) for (let z = -160; z <= 160 && !ok; z += 10) {
          p.ctl.position.set(x, p.ctl.groundAt(x, z) + 0.3, z); p.ctl.velocity.set(0, 0, 0); await step(1);
          ok = p.ctl.swimming;
        }
        if (!ok) return false;
        await step(40);
      }
      for (const [input, n] of s.before ?? []) { p.drive = { ...input }; await step(n); }
      p.drive = { ...s.input };
      if (s.launch) p.ctl.launch(p.ctl.position.clone().set(...s.launch));
      if (s.rope) p.ctl.tether(p.ctl.position.clone().add(p.ctl.position.clone().set(...s.rope)));
      if (s.impact) for (let i = 0; i < 400 && !p.ctl.impact; i++) await step(1);
      if (s.hurt) { await step(30); p.hurt(20); }
      if (s.die) { await step(30); p.die(); await step(0); window.riseAt = 150; }
      if (s.fallDie) {
        const v = window.game.vitals; v.fixed = false;
        await step(30); p.ctl.position.y += 60; for (let i = 0; i < 400 && !v.dead; i++) await step(1);
      }
      if (s.punch) { if (s.input.y) p.drive = s.input; await step(40); window.punches = 0; }
      if (s.drop) { await step(30); p.ctl.position.y += s.drop; p.ctl.velocity.set(0, 0, 0); await step(62); }
      if (s.coinJump) {
        await step(30);
        const coin = p.ctl.position.clone(); coin.y -= 0.05;
        p.ctl.position.y += 0.4; p.ctl.velocity.set(0, 14, 0);
        window.holding = () => { if (p.ctl.velocity.y > 0) p.gesture('push', coin); };
      }
      if (s.blow) {   // a blow shoving her that way (+z: from the front, as she looks to -z)
        await step(30); p.ctl.velocity.set(s.blow[0], 0, s.blow[1]); p.hurt(25);
      }
      if (s.skill) p.skill(s.skill, p.ctl.position.clone().add(p.ctl.position.clone().set(3, 1, -6)));
      if (s.drink) { await step(30); window.game.vials.drink(); }
      if (s.gesture) {
        const to = p.ctl.position.clone(); to.z -= 8; to.y += 1.4;
        p.gesture(s.gesture, to);
        if (s.gesture !== 'throw') window.holding = () => p.gesture(s.gesture, to);
      }
      return true;
    }, scene);
    if (!found) { console.log(`${name}: no encontré el lugar`); await page.close(); continue; }
    const frames = [];
    for (let i = 0; i < scene.count; i++) {
      const label = await page.evaluate(async (every) => {
        const p = window.game.player;
        for (let f = 0; f < every; f++) { if (window.punches != null && window.punches < 4 && !window.game.melee.attacking && window.game.melee.attack()) window.punches++; if (window.riseAt && --window.riseAt === 0) p.revive(); window.holding?.(); await window.lab.step(1 / 60, 1); if (p.drive) p.drive.jump = p.drive.roll = p.drive.crouch = false; }
        return p.skin.move;
      }, scene.every);
      frames.push({ label, png: (await page.screenshot()).toString('base64') });
    }
    await page.setViewportSize({ width: 1500, height: 300 * Math.ceil(frames.length / 5) });
    await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(5,300px);background:#222;font:12px sans-serif">${frames
      .map((f, i) => `<figure style="margin:0;position:relative"><img width="300" src="data:image/png;base64,${f.png}"><figcaption style="position:absolute;left:4px;top:4px;color:#fff;background:#000a;padding:1px 4px">${i * scene.every} ${f.label}</figcaption></figure>`).join('')}</body>`);
    writeFileSync(fileURLToPath(new URL(`${name}.png`, outDir('sheets'))), await page.screenshot());
    console.log(`${name}: ${[...new Set(frames.map((f) => f.label.replace(/#\d+/, '')))].join(' > ')}`);
    await page.close();
  }
  if (lab.errors.length) console.log('errores', lab.errors.slice(0, 5));
} finally { await lab.close(); }
