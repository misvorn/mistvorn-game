// Un video por rama de habilidades con sus efectos (G14 peltre, G15 estaño, G11 trago), para revisarlos en el celu: Vin
// contra tres soldados quietos, cada poder con su nombre arriba, a tiempo real (cada cuadro se dibuja y se espera lo que
// falta para 1/60 s). Lo graba el mismo navegador (MediaRecorder sobre una copia del lienzo con el nombre escrito): mp4
// si lo sabe hacer, si no webm. Deja out/videos/<rama>.mp4 y una foto por poder en out/videos/<rama>_<poder>.png.
// Uso: node tools/skill-video.mjs peltre|estano|cinc|laton|cobre|bronce|trago (después de npm run build).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const which = process.argv[2] ?? 'peltre';
/** Las de cinc, latón, cobre y bronce: cada una con su tecla (1 a 6), en orden, contra los soldados de `ahead`
 *  ([id, nombre, 'herido' si el apuntado tiene que estar con poca vida]). */
const SETS = {
  cinc: { metal: 'zinc', passives: ['zinc_contagion'], skills: [['zinc_fury', 'Ira'], ['zinc_panic', 'Pánico'], ['zinc_greed', 'Avaricia'],
    ['zinc_tame', 'Domar'], ['zinc_storm', 'Tormenta de emociones']] },
  laton: { metal: 'brass', passives: ['brass_quiet'], skills: [['brass_calm', 'Calma'], ['brass_dishearten', 'Desaliento'],
    ['brass_yield', 'Rendición', 'herido'], ['brass_crowd', 'Sosegar multitud'], ['brass_peace', 'Paz absoluta']] },
  cobre: { metal: 'copper', passives: ['copper_ambush', 'copper_closed_mind'], skills: [['copper_vanish', 'Desvanecerse'],
    ['copper_decoy', 'Señuelo'], ['copper_shared', 'Nube compartida'], ['copper_ghost', 'Fantasma']] },
  bronce: { metal: 'bronze', passives: ['bronze_foresee', 'bronze_rhythm', 'bronze_resonance'], skills: [['bronze_pulse', 'Pulso'],
    ['bronze_hunt', 'Cazar'], ['bronze_counter', 'Contrapulso']] },
}; 
const [X, Z] = (process.env.AT ?? '0,60').split(',').map(Number);   // la plaza central, abierta hacia -z
const dir = outDir('videos');
const lab = await openLab({ width: 960, height: 540 });
let page, file = '';
try {
  page = await lab.open('?q=low&capture&debug&skin=vin&soldados=3');
  await page.waitForFunction(() => window.game?.player.skin.ready && window.game.soldiers?.length === 3);
  await page.evaluate(([X, Z]) => {
    const { player: p, terrain, soldiers, camera, metals, progress, slots } = window.game;
    const gl = document.querySelector('canvas'), copy = Object.assign(document.createElement('canvas'), { width: 960, height: 540 });
    const ctx = copy.getContext('2d'), label = { textContent: '' };
    const type = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(copy.captureStream(60), { mimeType: type, videoBitsPerSecond: 6e6 }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const draw = () => {
      ctx.drawImage(gl, 0, 0, 960, 540);
      ctx.font = '600 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f2e6cc';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 8; ctx.fillText(label.textContent, 480, 48); ctx.shadowBlur = 0;
    };
    let last = performance.now();
    const step = async (n = 1) => {
      if (rec.state === 'inactive') rec.start(500);
      for (let i = 0; i < n; i++) {
        await window.lab.step(1 / 60, 1);
        draw();
        const wait = last + 1000 / 60 - performance.now();
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        last = performance.now();
      }
    };
    const put = async (ahead = [[0, -4], [-1.6, -3], [1.6, -3]]) => {
      p.ctl.position.set(X, terrain.heightAt(X, Z), Z); p.ctl.velocity.set(0, 0, 0);
      p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
      soldiers.forEach((s, i) => {
        const [x, z] = ahead[i];
        s.revive(); s.onHit = null; s.position.set(X + x, terrain.heightAt(X + x, Z + z), Z + z); s.velocity.set(0, 0, 0); s.stun(30);
      });
      const aim = soldiers[0].position.clone().setY(soldiers[0].position.y + 1.1);
      for (let i = 0; i < 20; i++) {
        const d = aim.clone().sub(camera.position);
        p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)) - 0.05, Math.atan2(-d.x, -d.z), 0);
        await window.lab.step(1 / 60, 1);
      }
    };
    const learn = (ids) => ids.forEach((id, i) => { progress.skills[id] = 3; progress.assignToSlot(id, i); });
    const tap = async (i) => { slots.press(`Digit${i + 1}`); await step(2); slots.release(`Digit${i + 1}`); };
    const burn = (m) => { if (!metals.burningMetals().includes(m)) metals.toggleBurn(m); };
    const stop = () => new Promise((done) => {
      rec.onstop = async () => {
        const bytes = new Uint8Array(await new Blob(parts, { type }).arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        done({ type, data: btoa(s) });
      };
      rec.stop();
    });
    window.film = { label, step, put, learn, tap, burn, stop };
  }, [X, Z]);
  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${which}_${name}.png`, dir)) });
  const say = (text) => page.evaluate((t) => { window.film.label.textContent = t; }, text);
  const run = (f, arg) => page.evaluate(f, arg);

  if (which === 'peltre') {
    await run(() => { const { learn, burn } = window.film; learn(['pewter_charge', 'pewter_slam', 'pewter_fury']); window.game.progress.skills.pewter_strike = 3; window.game.progress.skills.pewter_last_stand = 3; burn('pewter'); });
    await say('Embestida'); await run(() => window.film.put([[0, -7], [-3, -9], [3, -9]]));
    await run(async () => { await window.film.tap(0); await window.film.step(12); }); await shot('embestida'); await run(() => window.film.step(70));
    await say('Golpe reforzado'); await run(() => window.film.put([[0, -1.3], [-3, -6], [3, -6]]));
    await run(async () => { const { melee } = window.game; for (let i = 0; i < 3; i++) { melee.attack(); await window.film.step(i === 1 ? 10 : 28); } }); await shot('golpe'); await run(() => window.film.step(40));
    await say('Martillazo'); await run(() => window.film.put([[0, -3], [-3, -1], [3, -2]]));
    await run(async () => { await window.film.tap(1); await window.film.step(26); }); await shot('martillazo'); await run(() => window.film.step(90));
    await say('Último aliento'); await run(() => window.film.put([[0, -6], [-3, -8], [3, -8]]));
    await run(async () => { const { vitals } = window.game; vitals.health = 30; vitals.hurt(40); await window.film.step(40); }); await shot('aliento'); await run(() => window.film.step(150));
    await say('Furia'); await run(() => window.film.put([[0, -5], [-3, -7], [3, -7]]));
    await run(async () => { await window.film.tap(2); await window.film.step(60); }); await shot('furia'); await run(() => window.film.step(200));
  } else if (which === 'estano') {
    await run(() => { const { learn, burn } = window.film; learn(['tin_focus', 'tin_mark', 'tin_clear_mind', 'tin_extreme']); window.game.progress.skills.tin_ear = 3; burn('tin'); });
    const names = ['Foco', 'Marca del cazador', 'Mente despejada', 'Sentidos extremos'], files = ['foco', 'marca', 'mente', 'sentidos'];
    for (let i = 0; i < 4; i++) {
      await say(names[i]); await run(() => window.film.put([[0, -9], [-3, -12], [3, -12]]));
      await run(async (k) => { await window.film.tap(k); await window.film.step(30); }, i); await shot(files[i]); await run(() => window.film.step(150));
    }
  } else if (SETS[which]) {
    const { metal, skills, passives = [], ahead = [[0, -5], [-2.5, -7], [2.5, -7]], hold = 150 } = SETS[which];
    await run(([metal, ids, passives]) => {
      const { learn, burn } = window.film;
      learn(ids); for (const id of passives) window.game.progress.skills[id] = 3; burn(metal);
      window.game.coins.held = Math.max(window.game.coins.held, 20);
    }, [metal, skills.map((k) => k[0]), passives]);
    for (let i = 0; i < skills.length; i++) {
      await say(skills[i][1]); await run((a) => window.film.put(a), ahead);
      if (skills[i][2] === 'herido') await run(() => { const s = window.game.soldiers[0]; s.health = s.maxHealth * 0.2; });   // (la Rendición pide < 30 %)
      await run(async (k) => { await window.film.tap(k); await window.film.step(14); }, i); await shot(skills[i][0].split('_').slice(1).join('_'));
      console.log(skills[i][0], await run((m) => window.game[`${m}Skills`].events.slice(-2).map((e) => e.type), metal));
      await run((h) => window.film.step(h), hold);
    }
  } else if (which === 'trago') {
    await say('Trago de un frasco'); await run(() => window.film.put([[0, -40], [-6, -40], [6, -40]]));
    // de cerca y de frente (hacia donde apuntan sus pies): para ver la mano con el frasco
    await run(async () => {
      const { player: p, camera } = window.game, view = p.view;
      p.view = (cam, dt) => {
        view(cam, dt);
        const sk = p.skin, toes = sk.bone('LeftToeBase').add(sk.bone('RightToeBase')).multiplyScalar(0.5), hips = sk.bone('Hips');
        const f = toes.sub(hips).setY(0).normalize(), at = p.position.clone().setY(p.position.y + 1.4);   // su frente
        cam.position.set(at.x + f.x * 1.25 - f.z * 0.35, at.y + 0.05, at.z + f.z * 1.25 + f.x * 0.35);
        cam.lookAt(at.x, at.y - 0.05, at.z);
      };
      p.view(camera, 0);
      await window.film.step(30);
    });
    for (let n = 0; n < 2; n++) {
      await run(() => window.game.vials.drink());
      for (const [f, k] of [[28, 28], [8, 36], [8, 44], [8, 52]]) { await run((k) => window.film.step(k), f); await shot(`${n}_${k}`); }   // la mano en la boca y cómo baja
      await run(() => window.film.step(90));
    }
  }
  const { type, data } = await run(() => window.film.stop());
  file = fileURLToPath(new URL(`${which}.${type.includes('mp4') ? 'mp4' : 'webm'}`, dir));
  writeFileSync(file, Buffer.from(data, 'base64'));
  if (lab.errors.length) console.log('errores:', lab.errors);
} finally { await lab.close(); }
console.log('listo:', file);
