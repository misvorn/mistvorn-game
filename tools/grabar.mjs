// F34: graba escenas del juego para juzgarlas en movimiento y con sonido. El reloj lo lleva la herramienta, cuadro por cuadro
// (window.lab.step), así el video sale fluido aunque la compu sea lenta. Los sonidos se anotan con su momento y después se
// tocan en tiempo real, con el oyente donde estaba, y se graban de la salida del juego. (El ambiente de L67 no se graba.)
//   npm run build && node tools/grabar.mjs steel_shotgun tin_extreme combate …   una por habilidad o por escena (ESCENAS)
//   TAG=b: sufijo de los archivos (para comparar variantes)   Q=high: calidad de dibujo   SEG=3: s por habilidad   FROM=9 EVERY=2: los cuadros (a 30/s) de la tira
// Deja en out/grabar/: <nombre>.mp4, <nombre>.png (tira de cuadros) y <nombre>-audio.png (espectrograma); imprime el volumen.
// Necesita ffmpeg en el PATH.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const W = 960, H = 540, FPS = 30, FROM = Number(process.env.FROM ?? 9), EVERY = Number(process.env.EVERY ?? 2), TAG = process.env.TAG ? `-${process.env.TAG}` : '', dir = fileURLToPath(outDir('grabar'));
/** Lo que no es una habilidad: corre en la página con film (step, keys, put, tap) a mano. */
const ESCENAS = {
  combate: { foes: [[0, -2.6], [-2, -4], [2, -4]], run: async (f) => { for (let i = 0; i < 5; i++) { f.game.melee.attack(); await f.step(28); } await f.step(40); } },
  guardia: { foes: [[0, -5], [-40, -40], [40, -40]], awake: true, run: async (f) => { f.game.melee.block(true); f.game.soldiers[0].takeHit?.({ x: 0, y: 0, z: 0 }, 1, 'player', 'coin'); await f.step(240); } },
  correr: { foes: [[0, -40], [4, -40], [-4, -40]], run: async (f) => {
    await f.step(20); f.drive({ y: 1 }); await f.step(70); f.drive({ y: 1, sprint: true }); await f.step(80); f.drive({ y: 1, sprint: true, jump: true }); await f.step(6);
    f.drive({ y: 1, sprint: true }); await f.step(60); f.drive({ x: 1 }); await f.step(50); f.drive({}); await f.step(50); } },
  moneda: { foes: [[0, -9], [-3, -12], [3, -12]], burn: ['steel'], run: async (f) => { for (let i = 0; i < 4; i++) { f.game.slots.press(f.game.progress.coinKey); await f.step(4); f.game.slots.release(f.game.progress.coinKey); await f.step(30); } await f.step(30); } },
  iron_swing: { foes: [[0, -40], [-4, -40], [4, -40]], run: async (f) => {   // (se cuelga de un ancla a 14 m de alto, dos vaivenes, y suelta)
    const { game: g, step } = f, p = g.player, at = p.ctl.position.clone(); at.y += 14; at.z -= 10;
    g.registry.addFixed(at, 'ancla'); g.progress.skills.iron_swing = 3; g.progress.assignToSlot('iron_swing', 0);
    p.look.set(0.5, 0, 0); await step(5); g.slots.press('Digit1'); await step(110); g.slots.release('Digit1'); await step(70); } },
  dormido: { foes: [[0, -4], [-3, -6], [3, -6]], run: async (f) => { const [a, b] = f.game.soldiers; a.revive(); b.revive(); a.soothe(20, true); b.control(20); await f.step(150); } },
  alarma: { foes: [[0, -14], [-5, -16], [5, -16]], run: async (f) => {
    const [a, b] = f.game.soldiers; f.game.npcEvents.emit('alarm', { npc: a, kind: 'soldado', radius: 24 }); await f.step(120);
    f.game.npcEvents.emit('alarm', { npc: b, kind: 'ojo', radius: 45 }); await f.step(200); } },
};

/** What a skill needs before it can be used: prep runs before the recording; after, once it is used. */
const PREVIOS = {
  zinc_burst: { prep: async (f) => {   // (tres Provocar: las tres cargas)
    const { slots, progress } = f.game; progress.skills.zinc_provoke = 3; progress.assignToSlot('zinc_provoke', 1); slots.noCooldown = true;
    for (let i = 0; i < 3; i++) { slots.press('Digit2'); await f.step(4); slots.release('Digit2'); await f.step(50); } } },
  zinc_contagion: { prep: async (f) => { f.game.soldiers[0].riot(12); await f.step(5); } },
  brass_yield: { prep: async (f) => { const a = f.game.soldiers[0]; a.health = a.maxHealth * 0.15; } },
  brass_relief: { prep: async (f) => { f.game.vitals.health = 60; } },
  pewter_postpone: { after: async (f) => { for (let i = 0; i < 4; i++) { f.game.vitals.hurt(14); await f.step(20); } } },
};

const names = process.argv.slice(2);
if (!names.length) throw new Error(`qué grabar: un skill_id o ${Object.keys(ESCENAS).join(', ')}`);
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const lab = await openLab({ width: W, height: H });
try {
  for (const name of names) {
    const page = await lab.open(`?q=${process.env.Q ?? 'high'}&capture&debug&skin=vin&soldados=3`);
    await page.waitForFunction(() => window.game?.player.skin.ready && window.game.soldiers?.length === 3);
    await page.evaluate(() => {   // lo que va a los parlantes también va a la grabación
      const base = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...a) {
        if (to instanceof AudioDestinationNode) { const d = this.context.createMediaStreamDestination(); base.call(this, d); window.tap = d.stream; }
        return base.call(this, to, ...a);
      };
    });
    await page.keyboard.press('F9');   // (el contexto de audio nace con un gesto)
    await page.waitForTimeout(2500);     // (y baja sus grabaciones)
    const scene = ESCENAS[name] ?? null;
    const got = await page.evaluate(async ({ name, foes, awake, burn, run, prep, after, seg, W, H, every }) => {
      const g = window.game, { player: p, terrain, soldiers, camera, metals, progress, slots, sfx } = g, X = 0, Z = 60;
      const gl = document.querySelector('canvas'), copy = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = copy.getContext('2d');
      const frames = [], heard = [], ears = [], base = { play: sfx.play, update: sfx.update };
      let n = 0, rolling = false;
      sfx.play = (id, pos, o) => { sfx.plays[id] = (sfx.plays[id] ?? 0) + 1; if (rolling) heard.push([n, id, pos ? { x: pos.x, y: pos.y, z: pos.z } : null, o]); };
      sfx.update = () => {};
      // (el lienzo se copia apenas se dibuja: un instante después el navegador ya lo vació y saldría repetido)
      const render = g.post.render; g.post.render = (...a) => { render.apply(g.post, a); c.drawImage(gl, 0, 0, W, H); };
      const step = async (k = 1) => {
        for (let i = 0; i < k; i++) {
          await window.lab.step(1 / 60, 1);
          if (!rolling) continue;
          ears.push(camera.matrixWorld.toArray());
          if (n++ % every === 0) { frames.push(await new Promise((r) => copy.toBlob(async (b) => r(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', 0.9))); }
        }
      };
      const drive = (d) => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false, ...d }; };
      p.ctl.position.set(X, terrain.heightAt(X, Z), Z); p.ctl.velocity.set(0, 0, 0); drive({});
      soldiers.forEach((s, i) => { const [x, z] = foes[i]; s.revive(); s.position.set(X + x, terrain.heightAt(X + x, Z + z), Z + z); s.velocity.set(0, 0, 0); if (!awake) s.stun(60); });
      g.coins.collect?.(); g.coins.held = 60;
      const skill = !run;
      if (skill) { progress.skills[name] = 3; progress.assignToSlot(name, 0); }
      for (const m of burn ?? []) if (!metals.burningMetals().includes(m)) metals.toggleBurn(m);
      const aim = soldiers[0].position.clone().setY(soldiers[0].position.y + 1.1);
      for (let i = 0; i < 40; i++) { const d = aim.clone().sub(camera.position); p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)) - 0.05, Math.atan2(-d.x, -d.z), 0); await step(1); }
      if (prep) await (0, eval)(`(${prep})`)({ game: g, step, drive });
      rolling = true;
      await step(12);
      let used = true;
      if (skill) { used = slots.press('Digit1'); await step(4); slots.release('Digit1'); if (after) await (0, eval)(`(${after})`)({ game: g, step, drive }); await step(Math.round(seg * 60)); }
      else await (0, eval)(`(${run})`)({ game: g, step, drive });
      rolling = false;
      // el sonido, en tiempo real
      Object.assign(sfx, base);
      const rec = new MediaRecorder(window.tap), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
      rec.start(); await new Promise((r) => setTimeout(r, 300));
      const t0 = performance.now(), cam = camera.clone(); let h = 0;
      cam.matrixAutoUpdate = false;
      for (let t = 0; (t = Math.floor((performance.now() - t0) * 0.06)) < ears.length;) {
        cam.matrixWorld.fromArray(ears[t]); cam.getWorldPosition = (v) => v.setFromMatrixPosition(cam.matrixWorld);
        cam.getWorldDirection = (v) => v.set(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[9], -cam.matrixWorld.elements[10]).normalize();
        sfx.update(cam);
        for (; h < heard.length && heard[h][0] <= t; h++) sfx.play(heard[h][1], heard[h][2], heard[h][3]);
        await new Promise((r) => setTimeout(r, 5));
      }
      await new Promise((r) => { rec.onstop = r; rec.stop(); });
      const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
      return { used, frames: frames.map(b64), audio: b64(new Uint8Array(await new Blob(parts).arrayBuffer())), heard: heard.map(([f, id, , o]) => `${(f / 60).toFixed(2)} ${id}${o?.skill ? `:${o.skill}/${o.phase}` : ''}`) };
    }, { name, foes: scene?.foes ?? [[0, -6], [-2.5, -8], [2.5, -8]], awake: !!scene?.awake, burn: scene?.burn ?? null, run: scene ? String(scene.run) : null, prep: PREVIOS[name]?.prep ? String(PREVIOS[name].prep) : null, after: PREVIOS[name]?.after ? String(PREVIOS[name].after) : null, seg: Number(process.env.SEG ?? 3), W, H, every: 60 / FPS });
    const tmp = mkdtempSync(join(tmpdir(), 'grabar-')), out = (x) => join(dir, `${name}${TAG}${x}`);
    got.frames.forEach((f, i) => writeFileSync(join(tmp, `${String(i).padStart(5, '0')}.jpg`), Buffer.from(f, 'base64')));
    writeFileSync(join(tmp, 'a.webm'), Buffer.from(got.audio, 'base64'));
    ff('-framerate', String(FPS), '-i', join(tmp, '%05d.jpg'), '-ss', '0.3', '-i', join(tmp, 'a.webm'), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out('.mp4'));
    // (una habilidad: los cuadros seguidos desde que sale; una escena: repartidos por todo el video)
    const pick = scene ? `not(mod(n,${Math.ceil(got.frames.length / 12)}))` : `gte(n,${FROM})*not(mod(n-${FROM},${EVERY}))`;
    ff('-i', out('.mp4'), '-vf', `select='${pick}',crop=iw*0.6:ih*0.75:iw*0.2:ih*0.2,scale=512:-1,tile=4x3`, '-frames:v', '1', '-fps_mode', 'vfr', out('.png'));
    ff('-i', out('.mp4'), '-lavfi', 'showspectrumpic=s=900x320:scale=log:stop=12000', out('-audio.png'));
    const loud = spawnSync('ffmpeg', ['-hide_banner', '-i', out('.mp4'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    console.log(`${name}${TAG}: ${got.used ? '' : 'NO SE USÓ (sin lógica, sin nivel o en recarga); '}${(got.frames.length / FPS).toFixed(1)} s, ${/I:\s+(-?[\d.]+ LUFS)/.exec(loud.split('Summary').pop())?.[1]}, pico ${/Peak:\s+(-?[\d.inf]+ dBFS)/.exec(loud.split('Summary').pop())?.[1]}; suena: ${got.heard.join(', ') || 'nada'}`);
    rmSync(tmp, { recursive: true, force: true });
    await page.close();
  }
  if (lab.errors.length) console.log('errores:', [...new Set(lab.errors)].slice(0, 8));
} finally { await lab.close(); }
