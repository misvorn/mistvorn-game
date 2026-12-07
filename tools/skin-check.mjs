// Vin's mesh (src/character/skin.js): it loads and replaces the stickman, plays her own clips on the ground
// on the ground and in the air (standing, sprinting, braking, sneaking, jumping), taking turns between variants.
// Usage: node tools/skin-check.mjs (after npm run build). Leaves screenshots in out/skin/.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function skinCheck() {
  const lab = await openLab(), fails = [], dir = outDir('skin');
  const t = (name, ok) => { console.log(`${ok ? '  ok   ' : '  falla'} ${name}`); if (!ok) fails.push(name); };
  let res = null;
  try {
    const page = await lab.open('?q=low&capture&debug&sala=parkour&skin=vin');
    await page.waitForFunction(() => window.game?.player.skin.ready);
    const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, dir)) });
    const run = (input, frames) => page.evaluate(async ({ input, frames }) => {
      const p = window.game.player;
      p.drive = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false, ...input };
      p.look.set(-0.15, 1.4, 0);
      const worst = {};
      let elbow = 0, lowest = 0;
      const fold = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b));
      const BONES = { pelvis: 'Hips', handL: 'LeftHand', handR: 'RightHand', ankleL: 'LeftFoot', ankleR: 'RightFoot', head: 'Head' };
      for (let i = 0; i < frames; i++) {
        await window.lab.step(1 / 60, 1);
        if (i === 0) p.drive.jump = false;
        if (p.skin.move === 'follow') for (const [j, b] of Object.entries(BONES)) worst[j] = Math.max(worst[j] ?? 0, +p.skin.bone(b).distanceTo(p.man.joints[j]).toFixed(3));
        if (p.skin.move === 'follow') for (const [s, side] of [['L', 'Left'], ['R', 'Right']]) {
          const J = p.man.joints, B = (n) => p.skin.bone(side + n);
          elbow = Math.max(elbow, Math.abs(fold(B('Arm'), B('ForeArm'), B('Hand')) - fold(J[`shoulder${s}`], J[`elbow${s}`], J[`hand${s}`])));
        }
      }
      const toes = ['LeftToeBase', 'RightToeBase'].map((n) => p.skin.bone(n).y - p.ctl.position.y);
      lowest = +Math.min(...toes).toFixed(3); return { lowest, move: p.skin.move, elbow: +(elbow * 180 / Math.PI).toFixed(1), state: p.man.state, shown: p.skin.object.visible && !p.man.object.visible, worst };
    }, { input, frames });
    res = { idle: await run({}, 120) };
    await shot('idle');
    res.sprint = await run({ y: 1, sprint: true }, 60);
    await shot('sprint');
    res.brake = await run({}, 15);
    await run({}, 90);
    res.crouch = await run({ crouch: true }, 90);
    await shot('crouch');
    await run({ crouch: true }, 1);
    await run({}, 60);
    res.jump = await run({ y: 1, jump: true }, 20);
    await shot('jump');
    for (const [name, r] of Object.entries(res)) {
      t(`${name}: se ve Vin y no el monigote`, r.shown);
      if (name !== 'jump') {   // on the ground: her own clips, standing on the floor
        t(`${name}: usa sus clips de suelo (o la frenada)`, r.move === 'ground' || r.move.startsWith('stop'));
        t(`${name}: un pie en el piso o cerca`, r.lowest > -0.06 && r.lowest < 0.16);
      } else {
        t(`${name}: usa un clip de salto`, r.move.startsWith('jump'));
      }
    }
    // planted feet must not skate: horizontal speed of a toe while it is on the floor (rule: under 0.3 m/s)
    for (const [gait, input] of [['caminar', { walk: true }], ['correr', {}], ['sprint', { sprint: true }], ['sigilo', { crouch: true }]]) {
      const skate = await page.evaluate(async (input) => {
        const p = window.game.player, base = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false };
        const go = async (more, n, each) => { p.drive = { ...base, ...more }; for (let i = 0; i < n; i++) { await window.lab.step(1 / 60, 1); each?.(); } };
        if (p.ctl.crouched) await go({ crouch: true }, 1);
        p.ctl.position.set(-30, 0.05, 55); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.15, 1.4, 0);
        await go({}, 40);
        const { crouch, ...held } = input;   // crouch is a press that toggles: send it once
        await go({ ...input, y: 1 }, 1);
        await go({ ...held, y: 1 }, 44);
        const slips = [], from = p.ctl.position.clone();
        let last = null;
        await go({ ...held, y: 1 }, 90, () => {
          const now = ['LeftToeBase', 'RightToeBase'].map((n) => p.skin.bone(n));
          now.forEach((toe, i) => {
            const down = (t) => t.y - p.ctl.position.y < 0.07;
            if (last && down(toe) && down(last[i])) slips.push(Math.hypot(toe.x - last[i].x, toe.z - last[i].z) * 60);
          });
          last = now;
        });
        slips.sort((a, b) => a - b);
        const speed = Math.hypot(p.ctl.position.x - from.x, p.ctl.position.z - from.z) / 1.5;
        if (p.ctl.crouched) await go({ crouch: true }, 1);
        await go({}, 30);
        return { median: +(slips[slips.length >> 1] ?? 99).toFixed(2), p75: +(slips[Math.floor(slips.length * 0.75)] ?? 99).toFixed(2), n: slips.length, speed: +speed.toFixed(1) };
      }, input);
      console.log(`         ${gait}: pie apoyado ${skate.median} m/s (p75 ${skate.p75}), ${skate.n} muestras, a ${skate.speed} m/s`);
      t(`${gait}: el pie apoyado no patina`, skate.n > 20 && skate.median < 0.3);
    }
    // waiting still: she looks at her wrist
    await page.evaluate(() => { const p = window.game.player; p.ctl.position.set(-30, 0.05, 55); p.ctl.velocity.set(0, 0, 0); });
    const idle = await run({}, 90);
    const wait = await run({}, 330);
    t('quieta un rato mira el reloj: levanta la muñeca', wait.move.startsWith('wait') && idle.move === 'ground');
    // against a wall: sliding down it, and jumping throws her off the other way; a sprint climb let go ends hanging
    const wall = await page.evaluate(async () => {
      const p = window.game.player, base = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false };
      const go = async (at, input, n, until) => {
        p.drive = { ...base, ...input };
        for (let i = 0; i < n; i++) { await window.lab.step(1 / 60, 1); p.drive.jump = p.drive.crouch = false; if (until?.()) return true; }
        return !until;
      };
      const place = async (x, z, y = 0.05) => { p.look.set(0, 0, 0); if (p.ctl.crouched) await go(null, { crouch: true }, 1); p.ctl.position.set(x, y, z); p.ctl.velocity.set(0, 0, 0); await go(null, {}, 40); };
      const out = {};
      for (const sprint of [true, false]) {
        await place(18, 2);
        await go(null, { y: 1, sprint: true }, 200, () => p.ctl.traverse?.kind === 'climb');
        let top = 0;
        await go(null, { y: 1, sprint }, 90, () => { top = Math.max(top, p.ctl.position.y); return false; });
        out[sprint ? 'held' : 'let'] = { hanging: p.ctl.hanging, up: +p.ctl.position.y.toFixed(2), top: +top.toFixed(2), move: p.skin.move };
      }
      {   // still hanging from the last climb: body and feet outside the wall, hands still on the ledge
        const l = p.ctl.ledge, gap = (n) => p.skin.bone(n).sub(l.wall).dot(l.normal);
        out.hang = { body: +Math.min(...['Hips', 'Spine2', 'Head', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'].map(gap)).toFixed(3),
          hands: +Math.max(...[['LeftHand', 'handL'], ['RightHand', 'handR']].map(([b, j]) => p.skin.bone(b).y - p.man.joints[j].y).map(Math.abs)).toFixed(3) };
      }
      await place(18, -5.4, 4.5);
      p.ctl.position.set(18, 4.5, -5.4); p.ctl.velocity.set(0, -1, 0);
      out.slid = await go(null, { y: 1 }, 90, () => !!p.ctl.wallSlide);
      out.slideMove = p.skin.move; const z = p.ctl.position.z;
      await go(null, { jump: true }, 12);
      out.kick = { flip: p.ctl.flip != null, away: +(p.ctl.position.z - z).toFixed(2), move: p.skin.move };
      // how deep her hands go past a wall's face (negative = through it), braced on the ground and sliding in the air
      const depth = () => Math.min(...['LeftHand', 'RightHand'].map((n) => { const c = p.ctl.contact; return p.skin.bone(n).sub(c.point).dot(c.normal); }));
      await place(18, -6.9);
      await go(null, { y: 1, walk: true }, 40); await go(null, {}, 40);
      out.braced = p.ctl.contact ? +depth().toFixed(3) : null;
      await place(10.2, -23.2, 5); p.ctl.position.set(10.2, 5, -23.2); p.ctl.velocity.set(0, -1, 0);
      await go(null, { y: 1 }, 25);
      out.sliding = p.ctl.wallSlide ? +depth().toFixed(3) : null;
      // too high to climb: running up it, jump still throws her off
      await place(7, -19);
      await go(null, { y: 1, sprint: true }, 120, () => p.ctl.traverse?.kind === 'scramble');
      await go(null, { y: 1, sprint: true }, 8);
      await go(null, { jump: true }, 10);
      out.high = { flip: p.ctl.flip != null, vz: +p.ctl.velocity.z.toFixed(1), move: p.skin.move };
      // back to a wall: the camera stays on her side of it
      await place(18, -6.9); p.look.set(0, Math.PI, 0); p.drive = { ...base }; await window.lab.step(1 / 60, 60);
      const cam = window.game.camera.position, head = p.ctl.position.clone().setY(p.ctl.position.y + 1.6);
      out.camera = { z: +cam.z.toFixed(2), blocked: !!p.ctl.cast(head, cam.clone().sub(head).normalize(), cam.distanceTo(head)) };
      return out;
    });
    console.log(JSON.stringify(wall));
    t('apoyada en la pared, las manos no la atraviesan', wall.braced != null && wall.braced > 0.02);
    t('deslizando por la pared, las manos no la atraviesan', wall.sliding != null && wall.sliding > 0.02);
    t('en la pared demasiado alta, saltar la despide', wall.high.flip && wall.high.vz > 2);
    t('de espaldas a una pared, la cámara no pasa al otro lado', !wall.camera.blocked);
    t('trepando con Shift apretado sube arriba', !wall.held.hanging && wall.held.top > 3);
    t('trepando y soltando Shift queda colgada', wall.let.hanging && wall.let.move.startsWith('ledge'));
    t('colgada, el cuerpo y los pies no se meten en la pared', wall.hang.body > 0.05);
    t('colgada, las manos siguen a la altura del borde', wall.hang.hands < 0.15);
    t('cayendo contra una pared se desliza', wall.slid && wall.slideMove.startsWith('wallSlide'));
    t('saltar desde la pared: mortal y para el otro lado', wall.kick.flip && wall.kick.away > 0.4 && wall.kick.move.startsWith('kick'));
    // powers: from the waist up, so she keeps running with her own legs while her hands point at the metal
    const powers = await page.evaluate(async () => {
      const p = window.game.player, out = {};
      for (const [kind, hand] of [['push', 'LeftHand'], ['pull', 'RightHand']]) {
        p.drive = { x: 0, y: 0 }; p.ctl.position.set(0, p.ctl.groundAt(0, 8) + 0.05, 8); p.ctl.velocity.set(0, 0, 0); p.look.set(0, 0, 0);
        await window.lab.step(1 / 60, 90);
        const to = p.ctl.position.clone(); to.x += kind === 'pull' ? 3 : -3; to.z -= 9; to.y += 1.4;
        for (let i = 0; i < 40; i++) { p.drive = { x: 0, y: 1 }; p.gesture(kind, to); await window.lab.step(1 / 60, 1); }
        const arm = p.skin.bone(hand.replace('Hand', 'Arm')), aim = p.skin.bone(hand).sub(arm).angleTo(to.clone().sub(arm));
        out[kind] = { move: p.skin.move, aim: Math.round(aim * 180 / Math.PI) };
        await window.lab.step(1 / 60, 30);
      }
      // the metal behind her while she runs away from it: the torso turns only so far
      const flat = (l, r) => p.skin.bone(r).sub(p.skin.bone(l)).setY(0);
      let twisted = 0;
      for (let i = 0; i < 60; i++) {
        const behind = p.ctl.position.clone(); behind.z += 6; behind.x += 0.3; behind.y += 1.4;
        p.drive = { x: 0, y: 1 }; p.gesture('push', behind); await window.lab.step(1 / 60, 1);
        twisted = Math.max(twisted, flat('LeftArm', 'RightArm').angleTo(flat('LeftUpLeg', 'RightUpLeg')));
      }
      out.twisted = Math.round(twisted * 180 / Math.PI);
      // the three coin flicks: the elbow stays bent all along (a straight one looked like a stick)
      let straightest = 180;
      for (let n = 0; n < 3; n++) {
        await window.lab.step(1 / 60, 40);
        const to = p.ctl.position.clone(); to.z -= 6; to.y += 1.4;
        p.gesture('throw', to);
        for (let i = 0; i < 24; i++) {
          p.drive = { x: 0, y: 0 }; await window.lab.step(1 / 60, 1);
          const upper = p.skin.bone('RightForeArm').sub(p.skin.bone('RightArm')), fore = p.skin.bone('RightHand').sub(p.skin.bone('RightForeArm'));
          if (i > 3) straightest = Math.min(straightest, Math.round(upper.angleTo(fore) * 180 / Math.PI));
        }
      }
      out.elbowBend = straightest;
      // fingers: the card grip (index straight, ring folded) and the open hand after letting go
      const bend = (f) => {
        const [a, b, c] = [1, 2, 3].map((n) => p.skin.bone(`RightHand${f}${n}`));
        return Math.round(b.clone().sub(a).angleTo(c.sub(b)) * 180 / Math.PI);
      };
      await window.lab.step(1 / 60, 40);
      const ahead = p.ctl.position.clone(); ahead.z -= 6; ahead.y += 1.4;
      p.gesture('throw', ahead); await window.lab.step(1 / 60, 8);
      out.pinch = [bend('Index'), bend('Ring')];
      await window.lab.step(1 / 60, 10);
      out.flung = bend('Ring');
      return out;
    });
    console.log(JSON.stringify(powers));
    t('empujando y tirando sigue con sus piernas', powers.push.move === 'ground' && powers.pull.move === 'ground');
    t('con el metal atrás el torso no se retuerce', powers.twisted < 80);
    t('al tirar la moneda el codo no queda tieso', powers.elbowBend > 12);
    t('la mano toma la moneda con dos dedos y después se abre', powers.pinch[1] - powers.pinch[0] > 30 && powers.flung < powers.pinch[1] - 30);
    t('la mano apunta al metal', powers.push.aim < 15 && powers.pull.aim < 15);
    t('apagado vuelve el monigote', await page.evaluate(() => { const p = window.game.player; p.skin.toggle(false); return p.man.object.visible && !p.skin.object.visible; }));
    t('sin errores en la página', lab.errors.length === 0);
    await page.close();
  } finally {
    await lab.close();
  }
  writeFileSync(new URL('skin.json', dir), JSON.stringify({ res, errors: lab.errors, fails }, null, 2));
  if (fails.length) console.log(JSON.stringify(res), lab.errors.slice(0, 5));
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await skinCheck()) ? 0 : 1);
