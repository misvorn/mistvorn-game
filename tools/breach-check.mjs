// La brecha del barrio (L9), en el recorrido de referencia: el muro viejo cierra el callejón (caminando no se pasa),
// el acero empuja el carro contra el muro, el muro cae y por el callejón se llega a la parte de atrás de las casas.
// También: el hierro tira de un cajón (cobertura que se mueve) y un tirón a un farol nuevo del barrio te lleva hacia él.
// Uso: node tools/breach-check.mjs (después de npm run build). Escribe out/brecha.json.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { openLab, outDir } from './lab.mjs';

export async function breachCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'ok   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open('?q=low&capture&debug&en=-29.5,34');
    r = await page.evaluate(async () => {
      const { player: p, metals, steel, breach, registry, camera, terrain } = window.game;
      if (!breach) return { sin: true };
      const still = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false };
      const step = async (input, n, each) => { for (let i = 0; i < n; i++) { p.drive = { ...still, ...input }; await window.lab.step(1 / 60, 1); if (each?.()) return; } };
      const face = (x, z) => p.look.set(0, Math.atan2(p.ctl.position.x - x, p.ctl.position.z - z), 0);
      const aimAt = async (pt) => {
        for (let i = 0; i < 4; i++) {
          const d = pt.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step({}, 1);
        }
      };
      const put = async (x, z) => {
        steel.release('push'); steel.release('pull'); metals.stopAll();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); await step({}, 30);
      };
      const walkTo = async (x, z, n = 360) => { await step({ y: 1 }, n, () => { face(x, z); return Math.hypot(x - p.ctl.position.x, z - p.ctl.position.z) < 0.8; }); return +p.ctl.position.z.toFixed(2); };
      const [, , wz] = breach.at, out = { ladrillos: breach.bricks.length };
      await step({}, 60);
      out.enPie0 = breach.standing();

      // 1: con el muro en pie, por el callejón no se pasa (rodeando el carro por el costado)
      await put(-28.4, 35.4);
      out.cerrado = await walkTo(-28.4, wz + 4);

      // 2: el acero empuja el carro contra el muro
      await put(-29.5, 33.6);
      metals.toggleBurn('steel'); await step({}, 2);
      metals.setState('steel', 2);   // avivado
      await aimAt(breach.carro.position);
      steel.press('push');
      out.agarro = null;
      out.vCarro = 0;
      for (let i = 0; i < 180; i++) { await step({}, 1); if (i === 10) out.agarro = steel.grips.push.target?.label ?? null; const v = breach.carro.ref.body.velocity; out.vCarro = Math.max(out.vCarro, Math.hypot(v[0], v[2])); }
      steel.release('push'); metals.stopAll();
      await step({}, 120);
      out.carroZ = +breach.carro.position.z.toFixed(2);
      out.enPie1 = breach.standing();

      // 3: ahora el callejón lleva atrás de las casas (por el costado del carro, sobre los escombros)
      await put(-28.4, 34.2);
      out.abierto = await walkTo(-28.4, wz + 6, 600);

      // 4: el hierro tira de un cajón hacia vos (cobertura que se mueve)
      const caj = breach.cajones[0], c0 = caj.position.clone();
      await put(caj.position.x - 5, caj.position.z - 1.2);
      metals.toggleBurn('iron'); await step({}, 2);
      await aimAt(caj.position);
      steel.press('pull');
      out.agarroCajon = null;
      for (let i = 0; i < 60; i++) { await step({}, 1); if (i === 10) out.agarroCajon = steel.grips.pull.target?.label ?? null; }
      steel.release('pull'); metals.stopAll(); await step({}, 30);
      out.cajonMovido = +caj.position.distanceTo(c0).toFixed(2);

      // 5: tirón a un farol nuevo del barrio (atrás de la hilera)
      const far = registry.list('fixed').find((i) => Math.abs(i.position.x + 43) < 0.1 && Math.abs(i.position.z - 47.5) < 0.1);
      await put(-43, 56);
      metals.toggleBurn('iron'); await step({}, 2);
      await aimAt(far.position);
      steel.press('pull');
      const d0 = Math.hypot(p.ctl.position.x - far.position.x, p.ctl.position.z - far.position.z);
      let dMin = d0;
      for (let i = 0; i < 90; i++) { await step({}, 1); dMin = Math.min(dMin, Math.hypot(p.ctl.position.x - far.position.x, p.ctl.position.z - far.position.z)); }
      steel.release('pull'); metals.stopAll();
      out.farol = { desde: +d0.toFixed(1), minimo: +dMin.toFixed(1) };
      return out;
    });
    writeFileSync(new URL('brecha.json', outDir('')), JSON.stringify(r, null, 2));
    if (r.sin) t('hay brecha (sin WebGPU no hay física)', false);
    else {
      t('el muro se asienta entero', r.enPie0 === r.ladrillos, `${r.enPie0}/${r.ladrillos}`);
      t('con el muro en pie, el callejón no se pasa', r.cerrado < 41, `llega a z ${r.cerrado}`);
      t('el acero agarra el carro', r.agarro === 'carro', r.agarro ?? 'nada');
      t('el carro tira el muro', r.enPie1 < r.ladrillos * 0.6, `quedan ${r.enPie1}/${r.ladrillos}, carro en z ${r.carroZ}`);
      t('con el muro caído, el callejón lleva atrás de las casas', r.abierto > 42, `llega a z ${r.abierto}`);
      t('el hierro mueve un cajón', r.agarroCajon === 'cajón' && r.cajonMovido > 0.5, `${r.agarroCajon}, ${r.cajonMovido} m`);
      t('tirón a un farol del barrio', r.farol.minimo < r.farol.desde - 3, `${r.farol.desde} → ${r.farol.minimo} m`);
    }
    if (!r.sin) {   // GL2: la Embestida rompe el muro (con el carro quieto, desde adentro del callejón)
      const page2 = await lab.open('?q=low&capture&debug&en=-29.5,38.6');
      const c = await page2.evaluate(async () => {
        const { player: p, breach, terrain, progress, slots, camera } = window.game;
        const step = (n = 1) => window.lab.step(1 / 60, n);
        progress.skills.pewter_charge = 1; progress.assignToSlot('pewter_charge', 0);
        slots.noCooldown = true;
        await step(60);
        const antes = breach.standing(), [, , wz] = breach.at;
        p.ctl.position.set(-29.5, terrain.heightAt(-29.5, 38.6), 38.6); p.ctl.velocity.set(0, 0, 0);
        p.look.set(0, Math.PI, 0);   // mirando a +z, al muro
        await step(10);
        const key = progress.keyOf('pewter_charge'), ok = slots.press(key); slots.release(key);
        const y0 = p.ctl.position.y; let ymax = 0, vmax = 0;
        for (let i = 0; i < 240; i++) { await step(1); ymax = Math.max(ymax, p.ctl.position.y - y0); vmax = Math.max(vmax, p.ctl.velocity.length()); }
        return { antes, despues: breach.standing(), ok, z: +p.ctl.position.z.toFixed(1), wz, ymax: +ymax.toFixed(1), vmax: +vmax.toFixed(1) };
      });
      const page3 = await lab.open('?q=low&capture&debug&en=-31,64');
      const h = await page3.evaluate(async () => {
        const { player: p, breakHouse, terrain, progress, slots } = window.game;
        if (!breakHouse) return { sin: true };
        const step = (n = 1) => window.lab.step(1 / 60, n);
        progress.skills.pewter_charge = 1; progress.assignToSlot('pewter_charge', 0); slots.noCooldown = true;
        await step(90);
        const antes = breakHouse.fallen;
        p.ctl.position.set(-31, terrain.heightAt(-31, 64), 64); p.ctl.velocity.set(0, 0, 0);
        p.look.set(0, Math.PI / 2, 0);   // mirando a -x, a la pared este de la casa
        await step(10);
        const key = progress.keyOf('pewter_charge'), ok = slots.press(key); slots.release(key);
        await step(300);
        return { antes, despues: breakHouse.fallen, ok };
      });
      if (!h.sin) t('la Embestida le saca piezas a la pared de la casa (GL2)', h.ok && h.despues > h.antes + 3, `${h.antes} → ${h.despues} piezas caídas`);
      t('la Embestida rompe el muro (GL2)', c.ok && c.despues < c.antes * 0.8 && c.ymax < 3, `${c.antes} → ${c.despues} ladrillos en pie, sube ${c.ymax} m, vel máx ${c.vmax}`);
    }
    for (const e of lab.errors) { console.log(`  error en la página: ${e}`); fails.push(e); }
  } finally { await lab.close(); }
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await breachCheck() ? 0 : 1);
