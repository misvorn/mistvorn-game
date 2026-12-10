// Vin's mesh (src/character/skin.js): it loads and replaces the stickman, plays her own clips on the ground
// on the ground and in the air (standing, sprinting, braking, sneaking, jumping), taking turns between variants.
// Usage: node tools/skin-check.mjs (after npm run build). Leaves screenshots in out/skin/.
import { SKILLS } from '../src/character/gestures.js';
import { SKILLS as TREE } from '../src/progression/skill-tree.js';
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
      p.ctl.position.set(18, 4.5, -5.4); p.ctl.velocity.set(0, -1, -1.1);   // already heading into it (L44: little air control)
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
      {   // hang from the ledge again and let go (S); last, so it does not change how the others start
        await place(18, 2);
        await go(null, { y: 1, sprint: true }, 200, () => p.ctl.traverse?.kind === 'climb');
        await go(null, { y: 1 }, 90);
        await go(null, {}, 30);
        const seen = new Set();
        await go(null, { y: -1 }, 1);
        await go(null, {}, 40, () => { seen.add(p.skin.move.replace(/#\d+/, '')); return false; });
        out.release = [...seen].join(' ');
      }
      return out;
    });
    console.log(JSON.stringify(wall));
    t('apoyada en la pared, las manos no la atraviesan', wall.braced != null && wall.braced > 0.02);
    t('deslizando por la pared, las manos no la atraviesan', wall.sliding != null && wall.sliding > 0.02);
    t('en la pared demasiado alta, saltar la despide', wall.high.flip && wall.high.vz > 2);
    t('de espaldas a una pared, la cámara no pasa al otro lado', !wall.camera.blocked);
    t('trepando con Shift apretado sube arriba', !wall.held.hanging && wall.held.top > 3);
    t(`soltándose del borde cae sin el salto de parkour (${wall.release})`, wall.release.includes('letGo') && !wall.release.includes('drop'));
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
      // running one way and aiming the other, her hips come round to what she aims at (she walks backwards)
      for (let i = 0; i < 40; i++) {
        const ahead = p.ctl.position.clone(); ahead.z -= 8; ahead.y += 1.4;
        p.drive = { x: 0, y: -1 }; p.gesture('push', ahead); await window.lab.step(1 / 60, 1);
      }
      const hips = flat('LeftUpLeg', 'RightUpLeg');   // left to right: facing -z it points to +x
      out.retreat = Math.round(Math.abs(Math.atan2(hips.z, hips.x)) * 180 / Math.PI);
      p.drive = { x: 0, y: 0 }; await window.lab.step(1 / 60, 60);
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
      p.gesture('throw', ahead); await window.lab.step(1 / 60, 5);   // the coin has just left
      out.pinch = [bend('Index'), bend('Ring')];
      await window.lab.step(1 / 60, 13);
      out.flung = bend('Ring');
      return out;
    });
    console.log(JSON.stringify(powers));
    t('empujando y tirando sigue con sus piernas', powers.push.move === 'ground' && powers.pull.move === 'ground');
    t('con el metal atrás el torso no se retuerce', powers.twisted < 80);
    t(`corriendo hacia atrás de donde apunta, la cadera mira al blanco (${powers.retreat}°)`, powers.retreat < 30);
    t('al tirar la moneda el codo no queda tieso', powers.elbowBend > 12);
    t('la mano toma la moneda con dos dedos y después se abre', powers.pinch[1] - powers.pinch[0] > 30 && powers.flung < powers.pinch[1] - 30);
    t('la mano apunta al metal', powers.push.aim < 15 && powers.pull.aim < 15);
    // F9: she leans into curves, her head follows the camera, and after a long sprint she is winded
    const alive = await page.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      const tip = () => { const q = p.skin.object.quaternion; return +(2 * Math.acos(Math.min(Math.abs(q.w), 1)) * 180 / Math.PI).toFixed(1); };
      const headYaw = () => { const a = p.skin.bone('Head'), b = p.skin.bone('HeadTop_End'); return { x: b.x - a.x, z: b.z - a.z }; };
      p.look.set(0, 0, 0);
      p.drive = { x: 0, y: 1, sprint: true };
      await step(90);
      let curve = 0;
      for (let i = 0; i < 60; i++) { p.look.y += 0.03; await step(1); curve = Math.max(curve, tip()); }
      for (let i = 0; i < 360; i++) { p.look.y += 0.02; await step(1); }   // (in a circle, to stay on open ground)
      p.drive = { x: 0, y: 0 };
      await step(100);
      const winded = p.skin.move;
      await step(900);
      const rested = p.skin.move;
      return { curve, winded, rested };
    });
    console.log(JSON.stringify(alive));
    t('en una curva corriendo se inclina', alive.curve > 5);
    t('tras un esprint largo queda agitada', alive.winded.startsWith('breathe'));
    // F11 and F12: flying, falling hard and getting up are her own poses too (flying once crashed the frame loop)
    const rough = await page.evaluate(async () => {
      const p = window.game.player, seen = new Set(), step = async (n) => { for (let i = 0; i < n; i++) { await window.lab.step(1 / 60, 1); seen.add(p.skin.move.replace(/#\d+/, '')); } };
      const place = async () => { p.drive = { x: 0, y: 0 }; p.ctl.position.set(-30, 0.05, 55); p.ctl.velocity.set(0, 0, 0); await step(40); };
      await place(); seen.clear();
      p.ctl.launch(p.ctl.position.clone().set(0, 14, -10)); await step(60);
      const flight = [...seen];
      await place(); seen.clear();
      p.ctl.position.y += 28; await step(420);
      const fall = [...seen];
      // on the rope she hangs by her hands, next to the controller (a misordered line once threw her 60 m away)
      await place();
      p.ctl.position.y += 6; await step(1);
      const anchor = p.ctl.position.clone(); anchor.y += 9; anchor.z -= 7;
      p.ctl.tether(anchor);
      let off = 0;
      for (let i = 0; i < 90; i++) { await step(1); off = Math.max(off, p.skin.bone('Hips').distanceTo(p.man.joints.pelvis)); }
      p.ctl.tether(null);
      return { flight, fall, rope: +off.toFixed(2) };
    });
    console.log(JSON.stringify(rough));
    t('lanzada por un metal, vuela con su propia pose', rough.flight.includes('fly'));
    t('balanceándose no se separa de la cuerda', rough.rope < 2);
    t('tras una caída que lastima se levanta con su clip', rough.fall.some((m) => m.startsWith('up')));
    // lighting a metal plays on her arms (a missing gesture entry would crash the frame loop)
    const lit = await page.evaluate(async () => {
      const p = window.game.player;
      p.drive = { x: 0, y: 0 }; p.ctl.position.set(-30, 0.05, 55); p.ctl.velocity.set(0, 0, 0);
      await window.lab.step(1 / 60, 200);
      const at = p.ctl.position.clone(); at.z -= 4; at.y += 1.3;
      p.drive = { x: 0, y: 1 };
      p.gesture('burn', at, 'shout');   // (as player.js calls it when a metal lights up)
      await window.lab.step(1 / 60, 30);
      return p.skin.move;
    });
    t('encender un metal no frena sus piernas', lit === 'ground');
    // over a waist-high box one hand really lands on its top
    const street = await lab.open('?q=low&capture&debug&skin=vin');   // (the box is in the test grounds, not the room)
    await street.waitForFunction(() => window.game?.player.skin.ready);
    const palm = await street.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.look.set(0, 0, 0); p.ctl.position.set(-4, p.ctl.groundAt(-4, 41), 41); p.ctl.velocity.set(0, 0, 0);
      await step(40);
      p.drive = { x: 0, y: 1, sprint: true };
      let low = 9;
      for (let i = 0; i < 90; i++) {
        await step(1);
        const t = p.ctl.traverse;
        if (t?.kind === 'vault' && t.t > 0.25 && t.t < 0.6) low = Math.min(low, p.skin.bone('LeftHand').y - t.top.y, p.skin.bone('RightHand').y - t.top.y);
      }
      return +low.toFixed(2);
    });
    // dropping 2 m, she takes the landing pose just before touching down
    const ready = await street.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.ctl.position.set(-30, 0.05, 55); p.ctl.velocity.set(0, 0, 0);
      await step(60);
      p.ctl.position.y += 2; await step(1);
      for (let i = 0; i < 90; i++) { await step(1); if (!p.ctl.onFloor && p.skin.move.startsWith('land')) return true; }
      return false;
    });
    t('antes de tocar el piso ya prepara la caída', ready);
    // climbing: once her hands get to the edge they stay by it until she is pulling herself over
    const climb = await street.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.look.set(0, 0, 0); p.ctl.position.set(-9, p.ctl.groundAt(-9, 33), 33); p.ctl.velocity.set(0, 0, 0);
      await step(40);
      p.drive = { x: 0, y: 1, sprint: true };
      let high = -9, jump = 0, last = null;
      for (let i = 0; i < 70; i++) {
        await step(1);
        const lip = p.ctl.lip, hand = p.skin.bone('LeftHand');
        if (lip == null || p.skin.move.startsWith('ground')) continue;
        if (p.skin.bone('Hips').y < lip + 0.2) { high = Math.max(high, hand.y - lip); if (last != null) jump = Math.max(jump, last - hand.y); }   // (still pulling up)
        last = hand.y;
      }
      return { high: +high.toFixed(2), jump: +jump.toFixed(2) };
    });
    t(`trepando, la mano no se pasa del borde ni salta (arriba ${climb.high} m, tirón hacia abajo ${climb.jump} m)`, climb.high < 0.25 && climb.jump < 0.15);
    // sprinting straight she does not rock from side to side (the lean once read each stride's hip swing as a curve)
    const rock = await street.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.look.set(0, 0, 0); p.ctl.position.set(-10, p.ctl.groundAt(-10, 160) + 0.05, 160); p.ctl.velocity.set(0, 0, 0);
      await step(40);
      p.drive = { x: 0, y: 1, sprint: true };
      await step(90);
      const up = p.ctl.position.clone();
      let worst = 0;
      for (let i = 0; i < 90; i++) { await step(1); worst = Math.max(worst, Math.abs(up.set(0, 1, 0).applyQuaternion(p.skin.object.quaternion).x)); }
      return +worst.toFixed(3);
    });
    t(`esprintando derecho no se ladea (${rock} rad)`, rock < 0.03);
    await street.close();

    // a wall too tall: running up it, her legs keep working (this stretch once played the standing pose)
    const room = await lab.open('?q=low&capture&debug&sala=parkour&skin=vin');
    await room.waitForFunction(() => window.game.player.skin.ready);
    const wallRun = await room.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.look.set(0, 0, 0); p.ctl.position.set(7, 0.05, -17); p.ctl.velocity.set(0, 0, 0);
      await step(40);
      p.drive = { x: 0, y: 1, sprint: true };
      for (let i = 0; i < 120 && p.ctl.traverse?.kind !== 'scramble'; i++) await step(1);
      const knee = () => ['LeftFoot', 'RightFoot'].map((n) => p.skin.bone(n).sub(p.ctl.position));
      const sticks = () => { const { bones, body } = p.probe(); return Object.keys(bones).filter((k) => /foot|ankle|toe/i.test(k)).slice(0, 2).map((k) => p.ctl.position.clone().fromArray(bones[k]).sub(p.ctl.position.clone().fromArray(body))); };
      let was = knee(), stick = sticks(), vin = 0, man = 0;
      while (p.ctl.traverse?.kind === 'scramble') {
        await step(1);
        const now = knee(), s = sticks();
        vin += now[0].distanceTo(was[0]) + now[1].distanceTo(was[1]); man += s[0].distanceTo(stick[0]) + s[1].distanceTo(stick[1]);
        was = now; stick = s;
      }
      return { vin: +vin.toFixed(2), man: +man.toFixed(2) };
    });
    t(`corriendo por una pared alta mueve las piernas (Vin ${wallRun.vin} m, monigote ${wallRun.man} m)`, wallRun.vin > 1 && wallRun.man > 1);
    // hanging still she is not a statue: she breathes and shifts under her hands
    const hung = await room.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.drive = { x: 0, y: 0 }; p.ctl.position.set(18, 0.05, 2); p.ctl.velocity.set(0, 0, 0);
      await step(60);
      p.drive = { x: 0, y: 1, sprint: true }; await step(62);
      p.drive = { x: 0, y: 1 };
      for (let i = 0; i < 180 && !p.ctl.ledge; i++) await step(1);
      p.drive = { x: 0, y: 0 }; await step(60);
      const hips = () => p.skin.bone('Hips').sub(p.ctl.position);
      let was = hips(), moved = 0;
      for (let i = 0; i < 120; i++) { await step(1); const now = hips(); moved += now.distanceTo(was); was = now; }
      return { hanging: !!p.ctl.ledge, moved: +moved.toFixed(3) };
    });
    t(`colgada quieta respira y se acomoda (${hung.moved} m en 2 s)`, hung.hanging && hung.moved > 0.05);
    await room.close();

    // swimming she goes somewhere and her strokes show (it once crept at a walk holding one pose)
    const river = await lab.open('?q=low&capture&debug&skin=vin&en=300,320');   // (L61: el río calcado; la orilla norte, a ~40 m, sin puentes encima)
    await river.waitForFunction(() => window.game.player.skin.ready);
    const swim = await river.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.look.set(0, 0, 0); p.drive = { x: 0, y: 1 }; await step(90);
      const hand = () => p.skin.bone('LeftHand').sub(p.skin.bone('Hips'));
      const from = p.ctl.position.clone();
      let was = hand(), moved = 0;
      for (let i = 0; i < 90; i++) { await step(1); const now = hand(); moved += now.distanceTo(was); was = now; }
      return { went: +from.distanceTo(p.ctl.position).toFixed(1), moved: +moved.toFixed(2) };
    });
    t(`nadando avanza y da brazadas (${swim.went} m y la mano recorre ${swim.moved} m en 1,5 s)`, swim.went > 3 && swim.moved > 0.8);
    // swimming to the bank and walking out: no hop down off a wall
    const out = await river.evaluate(async () => {
      const p = window.game.player, seen = new Set();
      let dry = 0;
      for (let i = 0; i < 600 && dry < 60; i++) {
        await window.lab.step(1 / 60, 2);
        if (!p.ctl.swimming) { seen.add(p.skin.move.replace(/#\d+/, '')); if (p.ctl.onFloor) dry++; }
      }
      return { seen: [...seen].join(' '), dry };
    });
    t(`saliendo del agua camina (${out.seen})`, out.dry > 10 && out.seen === 'ground');
    await river.close();

    // drinking (T): a vial leaves the belt, reaches her lips as the metal comes back, and is thrown away
    const bar = await lab.open('?q=low&capture&debug&skin=vin&en=-10,160');
    await bar.waitForFunction(() => window.game.player.skin.ready);
    const drink = await bar.evaluate(async () => {
      const { player: p, vials, scene } = window.game, step = (n) => window.lab.step(1 / 60, n);
      const loose = () => scene.children.filter((o) => o.userData.vial);
      p.drive = { x: 0, y: 0 }; await step(40);
      const had = vials.charges;
      vials.drink(); await step(29);
      const mouth = p.skin.bone('Head'), at = loose()[0]?.position.distanceTo(mouth) ?? 9;
      await step(60);
      return { at: +at.toFixed(2), spent: had - vials.charges, empties: loose().length };
    });
    t(`al beber el frasco llega a la boca (a ${drink.at} m de la cabeza) y cae vacío`, drink.at < 0.23 && drink.spent === 1 && drink.empties === 1);
    await bar.close();

    // life (F10): a blow jolts her without stopping her, death takes her to the ground and coming back she gets up
    const hurt = await lab.open('?q=low&capture&debug&skin=vin&en=-10,160');
    await hurt.waitForFunction(() => window.game.player.skin.ready);
    const life = await hurt.evaluate(async () => {
      const { player: p, vitals } = window.game, step = (n) => window.lab.step(1 / 60, n);
      const up = (b) => p.skin.bone(b).y - p.ctl.position.y;
      const seen = async (n) => { const all = new Set(); for (let i = 0; i < n; i++) { await step(1); all.add(p.skin.move.replace(/#\d+/, '')); } return [...all].join(' > '); };
      vitals.fixed = false;
      p.drive = { x: 0, y: 0 }; await step(40);
      const head = p.skin.bone('Head');
      vitals.hurt(20); await step(8);
      const jolt = p.skin.bone('Head').distanceTo(head);
      await step(60);
      vitals.hurt(500);
      const dying = await seen(120), hips = up('Hips'), neck = up('Head');
      const rising = await seen(60);
      await step(90);
      const stood = up('Head');
      // from very high: the ragdoll takes the blow and she stays down instead of standing up to fall again
      p.ctl.position.y += 60; p.drive = { x: 0, y: 0 };
      for (let i = 0; i < 400 && !vitals.dead; i++) await step(1);
      let top = 0;
      const fall = await seen(60);
      for (let i = 0; i < 60 && vitals.dead; i++) { await step(1); top = Math.max(top, up('Head')); }
      return { jolt: +jolt.toFixed(2), dying, hips: +hips.toFixed(2), neck: +neck.toFixed(2), rising, stood: +stood.toFixed(2), top: +top.toFixed(2), fall };
    });
    console.log('  vida', JSON.stringify(life));
    t(`un golpe la sacude (${life.jolt} m la cabeza)`, life.jolt > 0.04);
    t('al morir cae al piso y al volver se levanta', life.dying.includes('death') && life.neck < 0.6 && life.rising.includes('revive') && life.stood > 1.2);
    t(`muerta por una caída no se vuelve a parar (cabeza a ${life.top} m)`, life.top < 0.7 && life.fall.includes('slam') && !life.fall.includes('follow'));

    // the left click: a four-blow combo, each fist out in front when melee deals the damage
    const punched = await hurt.evaluate(async () => {
      const { melee, player: p } = window.game, step = (n) => window.lab.step(1 / 60, n);
      await step(200);
      const fists = [], seen = [];
      for (const [i, hand] of ['LeftHand', 'RightHand', 'LeftHand', 'RightHand'].entries()) {
        for (let k = 0; k < 90 && melee.attacking; k++) await step(1);   // (asking early queues it)
        if (!melee.attack()) break;
        await step(Math.round(0.4 * [0.45, 0.5, 0.55, 0.7][i] * 60) + 1);
        const ahead = { x: -Math.sin(p.look.y), z: -Math.cos(p.look.y) }, at = p.skin.bone(hand), hips = p.skin.bone('Hips');
        fists.push(+((at.x - hips.x) * ahead.x + (at.z - hips.z) * ahead.z).toFixed(2));
        seen.push(p.skin.move.replace(/#\d+/, ''));
      }
      return { fists, seen: seen.join(' ') };
    });
    t(`cada golpe del combo llega adelante (${punched.fists.join(', ')} m; ${punched.seen})`, punched.fists.length === 4 && punched.fists.every((d) => d > 0.18) && punched.seen === 'punch0 punch1 punch2 punch3');
    // F11: pushing off a coin under her feet reads as a launch, not as shoving an object
    const jump = await hurt.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), seen = new Set();
      await step(90);
      const coin = p.ctl.position.clone(); coin.y -= 0.05;
      p.ctl.position.y += 1.5; p.ctl.velocity.set(0, 11, 0);
      let low = 0;
      for (let i = 0; i < 24; i++) { p.gesture('push', coin); await step(1); seen.add(p.skin.move.replace(/#\d+/, '')); }
      low = p.skin.bone('RightHand').y - p.skin.bone('RightArm').y;
      return { seen: [...seen].join(' '), low: +low.toFixed(2) };
    });
    t(`el salto sobre una moneda tiene su postura (${jump.seen}; la mano ${jump.low} m del hombro)`, jump.seen.includes('launch') && jump.low < -0.15);
    // F13-F20: every power plays its own clip standing; on the move her legs keep running
    const cast = await hurt.evaluate(async (ids) => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), missing = [];
      p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0);   // the coin jump left her high up
      await step(240);
      for (const id of ids) {
        await step(130);
        p.skill(id, p.ctl.position.clone().setZ(p.ctl.position.z - 5));
        await step(8);
        if (!p.skin.move.startsWith(id)) missing.push(`${id}: ${p.skin.move}`);
      }
      await step(130);
      p.drive = { x: 0, y: 1 };
      await step(60);
      p.skill(ids[0], p.ctl.position.clone().setZ(p.ctl.position.z - 5));
      await step(8);
      const running = p.skin.move;
      p.drive = { x: 0, y: 0 };
      return { missing, running };
    }, Object.keys(SKILLS));
    const broken = Object.entries(SKILLS).filter(([, s]) => !(s.hit > 0 && s.hit < 1 && s.keys.every((k, i) => k.at > (s.keys[i - 1]?.at ?? 0) && k.at < 1))).map(([id]) => id);
    t(`las coreografías tienen sus cuadros en orden (${broken.join(', ') || 'todas'})`, !broken.length);
    // iron, pewter and tin act on the key press (steel tells its own moment): the gesture must not lag behind
    const late = Object.entries(SKILLS).filter(([id, s]) => /^(iron|pewter|tin)_/.test(id) && (s.lands ?? s.hit * s.dur) > 0.45).map(([id]) => id);
    t(`los poderes que ya funcionan pegan a tiempo (${late.join(', ') || 'todos'})`, !late.length);
    const known = new Set(TREE.map((s) => s.id)), orphan = Object.keys(SKILLS).filter((id) => !known.has(id.replace(/_end$/, '')));
    t(`ningún gesto es de un poder que ya no está en el árbol (${orphan.join(', ') || 'ninguno'})`, !orphan.length);
    t(`ningún poder repite la coreografía de otro`, new Set(Object.values(SKILLS).map((s) => JSON.stringify(s.keys))).size === Object.keys(SKILLS).length);
    t(`los ${Object.keys(SKILLS).length} poderes tienen su gesto (${cast.missing.join(', ') || 'todos'})`, !cast.missing.length);
    t(`usar un poder corriendo no frena las piernas (${cast.running})`, cast.running.startsWith('ground'));
    // the finisher thrown sprinting: she passes the point she hits and must not turn back to it
    const sprint = await hurt.evaluate(async () => {
      const { melee, player: p } = window.game, step = (n) => window.lab.step(1 / 60, n);
      p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0); p.look.set(0, 0, 0);
      await step(120);
      p.drive = { x: 0, y: 1, sprint: true };
      await step(60);
      let worst = 1;
      for (let n = 0; n < 4; n++) {
        for (let k = 0; k < 90 && melee.attacking; k++) await step(1);
        melee.attack();
        for (let i = 0; i < 40 && melee.attacking; i++) {
          await step(1);
          const chest = p.skin.bone('RightArm').sub(p.skin.bone('LeftArm')), v = p.ctl.velocity;
          // her front is across the line of her shoulders; 1 = the way she runs, below 0 = turned back
          worst = Math.min(worst, (chest.z * v.x - chest.x * v.z) / (Math.hypot(chest.x, chest.z) * Math.hypot(v.x, v.z) || 1));
        }
      }
      p.drive = { x: 0, y: 0 };
      return +worst.toFixed(2);
    });
    t(`pegando a la carrera sigue de frente (${sprint})`, sprint > 0.3);
    // a hard fall that does not kill: down and up on her own clips, the same side she fell on
    const down = await hurt.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), seen = [];
      p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0);
      await step(240);
      p.ctl.position.y += 26;
      for (let i = 0; i < 100; i++) {
        await step(4);
        const m = p.skin.move.replace(/#\d+/, '');
        if (p.ctl.impact && seen.at(-1) !== m) seen.push(m);
      }
      return seen.join(' ');
    });
    t(`caída fuerte sin morir: cae y se levanta del mismo lado (${down})`, down === 'slam upBack');
    // the choreographies themselves: Sondeo takes both hands to her temples; a lunge faces where it goes
    const acted = await hurt.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n);
      p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0);
      await step(300);
      p.skill('bronze_probe', p.ctl.position.clone().setZ(p.ctl.position.z - 5));
      await step(40);
      const head = p.skin.bone('Head').clone(), temples = Math.max(p.skin.bone('LeftHand').distanceTo(head), p.skin.bone('RightHand').distanceTo(head));
      await step(180);
      p.skill('pewter_charge', p.ctl.position.clone().setZ(p.ctl.position.z - 5));
      p.ctl.charge({ x: 0, z: -1 }, 19, 0.4);
      await step(22);
      // forward is -z here: her head leads her hips
      return { temples: +temples.toFixed(2), lead: +(p.skin.bone('Hips').z - p.skin.bone('Head').z).toFixed(2), move: p.skin.move };
    });
    // no power may break an arm: how folded the elbow and how bent the wrist get, over every one of them
    const joints = await hurt.evaluate(async (ids) => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), at = (n) => p.skin.bone(n).clone();
      let elbow = [180, ''], wrist = [0, ''];
      p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0);
      await step(240);
      for (const id of ids) {
        await step(150);
        p.skill(id, p.ctl.position.clone().setZ(p.ctl.position.z - 5));
        for (let i = 0; i < 8; i++) {
          await step(9);
          for (const side of ['Left', 'Right']) {
            const s = at(`${side}Arm`), e = at(`${side}ForeArm`), h = at(`${side}Hand`), f = at(`${side}HandMiddle1`);
            const inside = s.sub(e).angleTo(h.clone().sub(e)) * 180 / Math.PI, bend = h.clone().sub(e).angleTo(f.sub(h)) * 180 / Math.PI;
            if (inside < elbow[0]) elbow = [inside, id];
            if (bend > wrist[0]) wrist = [bend, id];
          }
        }
      }
      return { elbow: [Math.round(elbow[0]), elbow[1]], wrist: [Math.round(wrist[0]), wrist[1]] };
    }, Object.keys(SKILLS));
    t(`ningún poder pliega el codo de más (mínimo ${joints.elbow[0]}° en ${joints.elbow[1]})`, joints.elbow[0] > 40);
    t(`ningún poder quiebra la muñeca (máximo ${joints.wrist[0]}° en ${joints.wrist[1]})`, joints.wrist[0] < 80);
    t(`Sondeo: las dos manos a las sienes (a ${acted.temples} m de la cabeza)`, acted.temples < 0.24);
    t(`Embestida: carga con el cuerpo hacia donde va (${acted.move}, cabeza ${acted.lead} m delante)`, acted.move.startsWith('pewter_charge') && acted.lead > 0.2);
    // F21-F24: arms out only with a drop at her toes, the body gives way from where the blow comes,
    // limbs that live in a long fall, and wary after a fight
    const polish = await hurt.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), at = (n) => p.skin.bone(n).clone();
      const home = async () => { p.drive = { x: 0, y: 0 }; p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0); p.look.set(0, 0, 0); await step(500); };
      const spread = () => +at('LeftHand').distanceTo(at('RightHand')).toFixed(2);
      await home();
      const open = spread();
      const blows = {};
      for (const [name, turn] of [['delante', Math.PI], ['atrás', 0], ['izquierda', -Math.PI / 2], ['derecha', Math.PI / 2]]) {
        await home();
        const lean = () => at('Head').sub(at('Hips')).setY(0);
        const toe = at('LeftToeBase').sub(at('LeftFoot')).setY(0).normalize();
        const push = toe.applyAxisAngle(at('Hips').set(0, 1, 0), turn), was = lean().dot(push);
        p.ctl.velocity.copy(push).multiplyScalar(5); p.hurt(25);
        await step(8);
        blows[name] = +(lean().dot(push) - was).toFixed(2);
      }
      await home();
      p.ctl.position.y += 60; await step(60);
      const rel = () => at('RightHand').sub(at('Hips'));
      let was = rel(), travel = 0;
      for (let i = 0; i < 30; i++) { await step(1); const now = rel(); travel += now.distanceTo(was); was = now; }
      await home();
      window.game.melee.attack();
      for (let i = 0; i < 150; i++) await step(1);
      return { open, blows, travel: +travel.toFixed(2), after: p.skin.move };
    });
    for (const [name, give] of Object.entries(polish.blows)) t(`golpe desde ${name}: el torso cede hacia el otro lado (${give} m)`, give > 0.03);
    t(`en una caída larga los brazos no quedan congelados (${polish.travel} m en medio segundo)`, polish.travel > 0.25);
    t(`después de pelear queda en guardia (${polish.after})`, polish.after.startsWith('alert'));
    // no whiplash: the furthest a hand travels in one frame, rolling from a stand and swapping powers
    const lash = await hurt.evaluate(async () => {
      const p = window.game.player, dt = 1 / 144, step = (n) => window.lab.step(dt, n);
      const home = async () => { p.drive = { x: 0, y: 0 }; p.ctl.position.set(-10, 0.05, 160); p.ctl.velocity.set(0, 0, 0); p.look.set(0, 0, 0); await step(500); };
      const hands = () => ['LeftHand', 'RightHand'].map((n) => p.skin.bone(n).clone().sub(p.skin.bone('Hips')));
      const watch = async (frames, each) => {
        let was = hands(), worst = 0;
        for (let i = 0; i < frames; i++) { each(i); await step(1); const now = hands(); worst = Math.max(worst, ...now.map((v, k) => v.distanceTo(was[k]))); was = now; }
        return +worst.toFixed(2);
      };
      const aim = (turn) => p.ctl.position.clone().add({ x: Math.sin(turn) * 8, y: 1.4, z: -Math.cos(turn) * 8 });
      await home();
      const roll = await watch(150, (i) => { p.drive = { x: 0, y: 0, roll: i === 0 }; });
      await home();
      const swap = await watch(300, (i) => { if (i < 100) p.gesture('push', aim(1.2)); else if (i === 100) p.gesture('throw', aim(-1.2)); else if (i > 170 && i < 220) p.gesture('push', aim(0)); });
      await home();
      const around = await watch(430, (i) => p.gesture('push', aim(i / 144 * 2.1)));
      // crouched, a power plays on her arms: she does not stand up for it
      await home();
      p.drive = { x: 0, y: 0, crouch: true }; await step(1); p.drive = { x: 0, y: 0 }; await step(200);
      p.skill('steel_coin_shield', aim(0), 0.55); await step(90);
      const crouched = p.skin.move;
      p.drive = { x: 0, y: 0, crouch: true }; await step(1); p.drive = { x: 0, y: 0 };
      return { roll, swap, around, crouched };
    });
    t(`rodando desde parada no hay latigazo (${lash.roll} m por cuadro)`, lash.roll < 0.25);
    t(`empujar, tirar una moneda y soltar sin saltos de brazo (${lash.swap} m por cuadro)`, lash.swap < 0.25);
    t(`el metal pasando por detrás no le revolea el brazo (${lash.around} m por cuadro)`, lash.around < 0.25);
    t(`agachada, un poder no la para (${lash.crouched})`, !lash.crouched.startsWith('steel_coin_shield'));
    await hurt.close();
    t(`pasando una caja apoya una mano arriba (a ${palm} m)`, palm > -0.05 && palm < 0.2);
    // the edge of a platform and the ledge: balance at the drop, shimmy to the side she goes, powers with one hand
    const ledge = await page.evaluate(async () => {
      const p = window.game.player, step = (n) => window.lab.step(1 / 60, n), at = (n) => p.skin.bone(n).clone();
      const place = async (x, y, z) => { p.skin.toggle(true); p.drive = { x: 0, y: 0 }; p.ctl.position.set(x, y, z); p.ctl.velocity.set(0, 0, 0); p.look.set(0, 0, 0); await step(200); };
      const spread = () => +at('LeftHand').distanceTo(at('RightHand')).toFixed(2);
      await place(7, 1.85, -0.55);
      p.drive = { x: 0, y: 1, walk: true }; await step(24); p.drive = { x: 0, y: 0 }; await step(90);
      const edge = spread();
      await place(18, 0.05, 2);
      for (const [d, n] of [[{ x: 0, y: 1, sprint: true }, 62], [{ x: 0, y: 1 }, 10], [{ x: 0, y: 0 }, 60]]) { p.drive = d; await step(n); }
      const hung = p.ctl.hanging;
      const right = at('RightHand').sub(at('LeftHand')).setY(0).normalize(), x0 = p.ctl.position.clone();
      p.drive = { x: 1, y: 0 }; await step(30);
      const went = +p.ctl.position.clone().sub(x0).dot(right).toFixed(2), clip = p.skin.move;
      p.drive = { x: 0, y: 0 }; await step(60);
      p.gesture('push', p.ctl.position.clone().add({ x: 0, y: 1.4, z: -8 }));
      for (let i = 0; i < 20; i++) { await step(1); p.gesture('push', p.ctl.position.clone().add({ x: 0, y: 1.4, z: -8 })); }
      const gap = +(Math.abs(at('LeftHand').y - at('RightHand').y) + Math.abs(at('LeftHand').z - at('RightHand').z)).toFixed(2);
      return { edge, hung, went, clip, gap, still: p.ctl.hanging };
    });
    t(`al filo de una plataforma abre los brazos (${ledge.edge} m entre manos, en la calle ${polish.open})`, ledge.edge > polish.open + 0.15);
    t(`colgada va a su derecha con el recorrido derecho (${ledge.went} m, ${ledge.clip})`, ledge.hung && ledge.went > 0.2 && ledge.clip.startsWith('shimmyR'));
    t(`colgada empuja con una mano y no se suelta (manos separadas ${ledge.gap} m)`, ledge.still && ledge.gap > 0.12);
    t('apagado vuelve el monigote',await page.evaluate(() => { const p = window.game.player; p.skin.toggle(false); return p.man.object.visible && !p.skin.object.visible; }));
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
