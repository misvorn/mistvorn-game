// Los efectos de las habilidades de acero (G12) en el juego, para revisarlos a ojo: Ráfaga, Escudo, Campo magnético,
// Lanza y el reventón del escudo (Ráfaga con el Escudo puesto), contra dos soldados quietos. Cuadros contados desde que
// se suelta la tecla (el poder sale en el golpe del gesto: 0,45-0,77 s).
// Uso: node tools/steel-vfx-sheet.mjs (después de npm run build). Deja out/acero-vfx/*.png.
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const FRAMES = { rafaga: [44, 48, 52, 58, 70], escudo: [26, 30, 36, 60, 200], campo: [38, 42, 48, 70, 200],
  lanza: [30, 33, 36, 40, 50], reventon: [44, 48, 54, 62, 80] };
const lab = await openLab({ width: 960, height: 540 }), dir = outDir('acero-vfx');
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&soldados=2');
  await page.waitForFunction(() => window.game?.player.skin.ready && window.game.soldiers?.length === 2);
  for (const [name, frames] of Object.entries(FRAMES)) {
    await page.evaluate(async (name) => {
      const { player: p, terrain, coins, progress, slots, steelSkills: K, soldiers, camera, metals } = window.game;
      const step = (n) => window.lab.step(1 / 60, n);
      const keys = { steel_coin_burst: 'Digit1', steel_coin_shield: 'Digit2', steel_magnetic_field: 'Digit3', steel_spear: 'Digit4' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 3; progress.assignToSlot(id, i); });
      for (const s of soldiers) s.onHit = null;
      coins.collect(); coins.held = 60; K.update(0);
      p.ctl.position.set(-5, terrain.heightAt(-5, 38), 38); p.ctl.velocity.set(0, 0, 0);
      p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
      soldiers.forEach((s, i) => { s.revive(); s.position.set(i ? -3.8 : -5.8, terrain.heightAt(-5, 32 - 3 * i), 32 - 3 * i); s.velocity.set(0, 0, 0); s.stun(30); });
      if (!metals.burningMetals().includes('steel')) metals.toggleBurn('steel');
      const aim = soldiers[0].position.clone().setY(soldiers[0].position.y + 1.1);
      for (let i = 0; i < 30; i++) {
        const d = aim.clone().sub(camera.position);
        p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
        await step(1);
      }
      const tap = async (id) => { slots.press(keys[id]); await step(2); slots.release(keys[id]); };
      if (name === 'reventon') { await tap('steel_coin_shield'); await step(60); }
      await tap({ rafaga: 'steel_coin_burst', escudo: 'steel_coin_shield', campo: 'steel_magnetic_field', lanza: 'steel_spear', reventon: 'steel_coin_burst' }[name]);
    }, name);
    let at = 0;
    for (const f of frames) {
      await page.evaluate((n) => window.lab.step(1 / 60, n), f - at);
      at = f;
      await page.screenshot({ path: fileURLToPath(new URL(`${name}_${String(f).padStart(3, '0')}.png`, dir)) });
      console.log(name, f, await page.evaluate(() => ({ vivos: window.game.vfx.live, aire: window.game.post.air.active,
        eventos: window.game.steelSkills.events.slice(-3).map((e) => e.type) })));
    }
    await page.evaluate(() => window.lab.step(1 / 60, 240));
  }
} finally { await lab.close(); }
