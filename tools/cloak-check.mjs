// La capa de bruma (G21): cuántas veces las tiras de cada lado tocan los brazos y el cuerpo, y cuánto se abre el primer
// tramo de cada una (0° colgando, 90° de costado), quieta, caminando y corriendo. Los dos lados tienen que dar parecido:
// con la capa girada, las de la derecha se montaban sobre el brazo. Uso: node tools/cloak-check.mjs (después de
// npm run build).
import { openLab } from './lab.mjs';
const lab = await openLab({ width: 400, height: 300 });
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&capa&en=-10,74');
  await page.waitForFunction(() => window.game?.player.skin.cloakSim);
  for (const mode of ['quieta', 'camina', 'corre']) {
    const r = await page.evaluate(async (mode) => {
      const g = window.game, p = g.player, c = p.skin.cloakSim.debug;
      window.groundY ??= p.ctl.position.y;
      p.ctl.position.set(-10, window.groundY, 74); p.ctl.velocity.set(0, 0, 0);
      p.drive = { x: 0, y: mode === 'quieta' ? 0 : 1, walk: mode === 'camina' };
      await window.lab.step(1 / 60, 60);
      const V = p.ctl.position.constructor, w = new V(), q = new V(), d = new V();
      const touch = { izq: 0, der: 0 }, flare = { izq: 0, der: 0 }, maxFlare = { izq: 0, der: 0 };
      const names = c.capsules.map((cap) => cap.a.name);
      for (let f = 0; f < 90; f++) {
        await window.lab.step(1 / 60, 1);
        // cada capa: primera mitad a su izquierda, segunda a su derecha
        let start = 0;
        for (const s of c.strips) {
          const L = s.layer, side = s.row < L.strips / 2 ? 'izq' : 'der';
          for (let k = 1; k < s.p.length; k++) {
            c.capsules.forEach((cap, ci) => {
              if (!/Arm|Shoulder/.test(cap.a.name)) return;
              q.subVectors(s.p[k], cap.pa); const t = Math.min(Math.max(q.dot(cap.d) / cap.l2, 0), 1);
              if (w.copy(cap.pa).addScaledVector(cap.d, t).distanceTo(s.p[k]) < cap.r + L.skin + 0.01) touch[side]++;
            });
          }
          // qué tan horizontal sale el primer tramo (0 = colgando, 90 = de costado)
          d.subVectors(s.p[3], s.p[0]).normalize();
          const ang = Math.acos(Math.min(1, -d.y)) * 180 / Math.PI;
          if (ang > 55) flare[side]++;
          maxFlare[side] = Math.max(maxFlare[side], Math.round(ang));
        }
      }
      return { touch, flare, maxFlare };
    }, mode);
    console.log(mode, JSON.stringify(r));
  }
} finally { await lab.close(); }
