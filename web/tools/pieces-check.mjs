// Piezas despiertas (W19): una reja, una puerta con bisagras y un carro en la física (three-avbd), que el acero y
// el hierro mueven con impulsos, y un muro viejo de ladrillo. En pie no se rompe ni se mueve nada; empujar la puerta la hace
// girar en sus bisagras sin soltarse; tirar del carro (150 kg, más que vos) lo acerca y te acerca a vos; y la reja empujada tumba el muro.
// Sin WebGPU no hay física: pasa avisándolo (como structure-check). Uso: node tools/pieces-check.mjs (después de npm run build).
// Escribe out/pieces/pieces.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function piecesCheck() {
  const lab = await openLab(), fails = [];
  let r = null;
  try {
    const page = await lab.open('?q=low&capture&debug&en=22,40');
    r = await page.evaluate(async () => {
      const { player: p, terrain, camera, metals, steel, pieces, registry } = window.game, DT = 1 / 60, res = {};
      if (!pieces) return null;
      const V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const put = async (x, z) => {
        steel.release('push'); steel.release('pull'); metals.stopAll();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); still(); p.look.set(-0.1, 0, 0);
        await step(20);
      };
      const aimAt = async (pt) => {
        for (let i = 0; i < 4; i++) {
          const d = pt.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
      };
      const s = pieces.structure;
      const home = s.pieces.map((pc) => new V(pc.pos[0], pc.pos[2], -pc.pos[1]));
      const fallen = () => s.pieces.reduce((n, pc, i) => n + (pc.role === 'muro' && home[i].distanceTo(new V(...s.bodies[i].position)) > 0.3 ? 1 : 0), 0);
      const bricks = s.pieces.filter((pc) => pc.role === 'muro').length;
      still();
      let t = 0;
      while (!pieces.armed && t < 600) { await step(); t++; }
      await step(60);
      res.enPie = { armado: pieces.armed, cuadros: t, rotas: s.broken, caidos: fallen(), ladrillos: bricks,
        registro: registry.list('body').filter((i) => pieces.items.includes(i)).map((i) => i.label).sort().join(','),   // (las del pórtico son otras)
        sigue: pieces.items.every((i) => i.position.distanceTo(new V(...i.ref.body.position)) < 1e-3) };

      // la puerta: empujada desde 5 m gira en sus bisagras y no se suelta
      const P = pieces.puerta, h0 = new V(...pieces.hinges[0].anchorWorld);
      await put(P.position.x, P.position.z + 5);
      metals.toggleBurn('steel'); await step(2);
      await aimAt(P.position);
      steel.press('push');
      let ang = 0;
      for (let i = 0; i < 60; i++) {
        await step();
        const rot = P.ref.body.rotation;   // giro alrededor de y: 2·asin(|qy|) si gira solo en y
        ang = Math.max(ang, 2 * Math.asin(Math.min(1, Math.abs(rot[1]))) * 180 / Math.PI);
      }
      steel.release('push'); await step(30);
      const edge = new V(-0.5, -0.8, 0).applyQuaternion(new (camera.quaternion.constructor)(...P.ref.body.rotation)).add(new V(...P.ref.body.position));
      res.puerta = { agarro: steel.stats.kicks > 0, giroMax: +ang.toFixed(1), bisagra: +edge.distanceTo(h0).toFixed(3) };

      // el carro (150 kg): tirar con hierro desde 8 m lo acerca, y te acerca a vos (pesa más que vos)
      const C = pieces.carro, c0 = C.position.clone();
      await put(C.position.x, C.position.z + 8);
      const me0 = p.ctl.position.clone();
      metals.toggleBurn('iron'); await step(2);
      await aimAt(C.position);
      steel.press('pull');
      let fovPull = null;
      for (let i = 0; i < 90; i++) { await step(); if (i === 40) fovPull = camera.fov; }
      steel.release('pull'); await step(20);
      res.carro = { movio: +C.position.distanceTo(c0).toFixed(2), meAcerque: +(me0.z - p.ctl.position.z).toFixed(2), fov: fovPull && +fovPull.toFixed(2) };

      // la reja: empujada desde 5 m sale lanzada contra el muro y lo tumba
      const R = pieces.reja, r0 = R.position.clone();
      await put(R.position.x, R.position.z + 5);
      metals.toggleBurn('steel'); await step(2);
      await aimAt(R.position);
      const kicks0 = steel.stats.kicks;
      steel.press('push');
      let vMax = 0, fovPush = null, zMin = r0.z;
      for (let i = 0; i < 90; i++) { await step(); vMax = Math.max(vMax, pieces.velocity(R).length()); zMin = Math.min(zMin, R.position.z); if (i === 20) fovPush = camera.fov; }
      steel.release('push');
      await step(180);
      const wallZ = home[s.pieces.findIndex((pc) => pc.role === 'muro')].z;
      res.reja = { impulsos: steel.stats.kicks - kicks0, velMax: +vMax.toFixed(1), fov: fovPush && +fovPush.toFixed(2), avanzo: +(r0.z - zMin).toFixed(2),
        llegoAlMuro: zMin < wallZ + 0.6, caidos: fallen(), ladrillos: bricks, rotas: s.broken };
      return res;
    });
    if (!r) console.log('piezas despiertas: sin WebGPU en este navegador, no se prueba');
    else {
      const t = (name, ok) => { if (!ok) fails.push(name); };
      const e = r.enPie;
      t(`en pie: armado (${e.cuadros} cuadros), sin soldaduras rotas (${e.rotas}) ni ladrillos caídos (${e.caidos}/${e.ladrillos})`, e.armado && e.rotas === 0 && e.caidos === 0);
      t(`en el registro: carro, puerta y reja (${e.registro}) y siguen a sus cuerpos`, e.registro === 'carro,puerta,reja' && e.sigue);
      t(`la puerta gira en sus bisagras (${r.puerta.giroMax}°) sin soltarse (${r.puerta.bisagra} m)`, r.puerta.agarro && r.puerta.giroMax > 30 && r.puerta.bisagra < 0.25);
      t(`tirar del carro lo acerca (${r.carro.movio} m) y te acerca a vos (${r.carro.meAcerque} m)`, r.carro.movio > 0.5 && r.carro.meAcerque > 3);
      t(`tirando, el FOV se cierra (${r.carro.fov})`, Math.abs(r.carro.fov - 72.5) < 0.8);
      t(`la reja sale lanzada (${r.reja.velMax} m/s, ${r.reja.impulsos} impulsos) y llega al muro (avanzó ${r.reja.avanzo} m)`, r.reja.velMax > 6 && r.reja.impulsos > 10 && r.reja.llegoAlMuro);
      t(`empujando, el FOV se abre (${r.reja.fov})`, Math.abs(r.reja.fov - 79) < 0.8);
      t(`la reja tumba el muro (${r.reja.caidos}/${r.reja.ladrillos} ladrillos caídos, ${r.reja.rotas} soldaduras rotas)`, r.reja.caidos >= 12 && r.reja.rotas >= 80);
      console.log(JSON.stringify(r));
    }
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('pieces.json', outDir('pieces')), JSON.stringify({ fails, r }, null, 1));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`piezas despiertas: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await piecesCheck()) ? 0 : 1);
