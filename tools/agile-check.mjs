// Parkour y apuntado, en el juego sin pantalla: esprintando pasa una caja y una pared y sube la plataforma sin
// atravesar nada; saltando contra una pared rebota una vez; con hierro, lo que mirás queda marcado antes del clic.
// Uso: node tools/agile-check.mjs (después de npm run build). Escribe out/agile/agile.json y capturas.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function agileCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab(), shot = (page, name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, outDir('agile'))) });
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    await page.evaluate(() => {
      const { player: p, terrain } = window.game;
      window.drive = (o = {}) => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false, ...o }; };
      window.put = async (x, z) => { p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); window.drive(); p.look.set(-0.2, 0, 0); await window.lab.step(1 / 60, 40); };
      window.run = async (x, z, seconds, until = null) => {
        await window.put(x, z); window.drive({ y: 1, sprint: true });
        const res = { kinds: [], inside: 0, top: 0 };
        for (let i = 0; i < seconds * 60; i++) {
          await window.lab.step(1 / 60);
          const k = p.ctl.traverse?.kind;
          if (k && res.kinds.at(-1) !== k) res.kinds.push(k);
          if (!k) res.inside = Math.max(res.inside, p.ctl.inside());
          res.top = Math.max(res.top, p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z));
          if (until && k === until) break;
        }
        res.z = p.ctl.position.z;
        return res;
      };
    });
    r.box = await page.evaluate(() => window.run(-4, 41, 1.15));
    r.wall = await page.evaluate(() => window.run(-5, 36.2, 1.1));
    r.platform = await page.evaluate(() => window.run(-9, 33, 1.1));
    await page.evaluate(async () => { await window.run(-9, 33, 1, 'climb'); await window.lab.step(1 / 60, 6); });
    await shot(page, 'climb');
    await page.evaluate(async () => { await window.run(-4, 41, 1, 'vault'); await window.lab.step(1 / 60, 8); });
    await shot(page, 'vault');
    r.kick = await page.evaluate(async () => {
      const { player: p } = window.game;
      await window.put(-5, 35.4);
      window.drive({ y: 1, jump: true }); await window.lab.step(1 / 60);
      window.drive({ y: 1 }); await window.lab.step(1 / 60, 10);   // (F43: el salto nuevo sube más rápido y hacia el cuadro 11 ya se cuelga del borde sola; 10 es antes del borde)
      window.drive({ y: 1, jump: true }); await window.lab.step(1 / 60);
      const first = { vy: p.ctl.velocity.y, vz: p.ctl.velocity.z };
      window.drive({ y: 1 }); await window.lab.step(1 / 60, 3);
      const vy = p.ctl.velocity.y;
      window.drive({ y: 1, jump: true }); await window.lab.step(1 / 60);
      return { ...first, again: p.ctl.velocity.y > vy };
    });
    r.aim = await page.evaluate(async () => {
      const { player: p, metals, steel, registry, camera, coins } = window.game;
      await window.put(6, 64);
      const farol = registry.list('fixed').find((i) => Math.abs(i.position.x - 6) < 0.1 && Math.abs(i.position.z - 52) < 0.1);
      const look = async (dp, dy) => {
        for (let i = 0; i < 6; i++) {
          const d = farol.position.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)) + dp, Math.atan2(-d.x, -d.z) + dy, 0);
          await window.lab.step(1 / 60);
        }
      };
      const off = steel.aimed;
      metals.toggleBurn('iron');
      await look(0.05, 0.08);   // un poco corrido: la ayuda lo agarra igual
      const a = steel.aimed;
      const res = { off: off == null, label: a?.item.label, pull: a?.pull, push: a?.push, anchored: a?.anchored,
        ring: !document.querySelector('.th-ring').hidden, tag: document.querySelector('.th-tag').textContent };
      const tagEl = document.querySelector('.th-tag');
      await look(0, 0);
      window.game.targetHud.text = false; await window.lab.step(1 / 60);   // (antes la I; ahora es el inventario, L20)
      res.noText = tagEl.hidden && !document.querySelector('.th-ring').hidden;
      window.game.targetHud.text = true; await window.lab.step(1 / 60);
      res.textBack = !tagEl.hidden;
      metals.stopAll(); p.look.set(-0.3, 0, 0); await window.lab.step(1 / 60, 3);
      res.coin = !!coins.preview(); res.coinMark = !document.querySelector('.th-coin').hidden;
      res.ringGone = document.querySelector('.th-ring').hidden;
      metals.toggleBurn('iron');
      await look(0, 0);
      return res;
    });
    await shot(page, 'aim');
    t('pasa la caja saltándola, sin atravesarla', r.box.kinds.includes('vault') && r.box.inside < 0.02 && r.box.z < 37);
    t('trepa la pared sin quedar adentro', r.wall.kinds.length > 0 && r.wall.z < 34.4 && r.wall.inside < 0.02);
    t('sube la plataforma de 2,2 m corriendo', r.platform.kinds.includes('climb') && r.platform.top > 2.1 && r.platform.inside < 0.02);
    t('rebota contra la pared, una sola vez', r.kick.vy > 4.5 && r.kick.vz > 4 && !r.kick.again);
    t('sin metales no apunta a nada', r.aim.off);
    t('con hierro marca el farol antes del clic', r.aim.label === 'farol' && r.aim.pull && !r.aim.push && r.aim.anchored && r.aim.ring && r.aim.tag.includes('tirar'));
    t('I oculta y muestra el texto, sin sacar el anillo', r.aim.noText && r.aim.textBack);
    t('sin acero ni hierro muestra dónde pega la moneda', r.aim.coin && r.aim.coinMark && r.aim.ringGone);
    t('sin errores en la página', lab.errors.length === 0);
  } finally {
    await lab.close();
  }
  writeFileSync(new URL('agile.json', outDir('agile')), JSON.stringify(r, null, 2));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  FALLA: ${f}`);
  if (lab.errors.length) console.log(lab.errors.join('\n'));
  console.log(`parkour y apuntado: ${fails.length ? 'FALLA' : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await agileCheck() ? 0 : 1);
