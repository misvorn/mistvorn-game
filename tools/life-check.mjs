// L67: plantas, animales, espectros de la bruma, ashmounts y sonido ambiente.
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function lifeCheck() {
  const fails = [];
  const t = (name, ok, extra = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${extra ? ` (${extra})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open('?q=low&capture&debug&silencio&hora=noche&en=700,-800');
    r = await page.evaluate(async () => {
      const { life, player: p, region, weather } = window.game, DT = 1 / 60, res = {};
      await life.ready; await window.lab.step(DT, 60);
      const kinds = {}; for (const a of life.animals) kinds[a.kind] = (kinds[a.kind] ?? 0) + 1;
      res.kinds = kinds; res.stats = { ...life.stats };
      // colores: nada verde en las plantas ni en los animales
      const green = (c) => c.g > c.r * 1.15 && c.g > c.b * 1.15;
      const bad = [];
      for (const m of life.plantMeshes.filter(Boolean)) { const c = new m.material.color.constructor(); if (m.instanceColor) for (let i = 0; i < Math.min(m.count, 400); i++) { m.getColorAt(i, c); if (green(c)) bad.push(i); } else if (green(m.material.color)) bad.push('mat'); }
      res.green = bad.length;
      // los animales se mueven y los de afuera huyen si te acercás
      const sheep = life.animals.find((a) => a.kind === 'oveja'), before = sheep.g.position.clone();
      p.ctl.position.set(sheep.g.position.x + 6, sheep.g.position.y + 0.5, sheep.g.position.z); p.ctl.velocity.set(0, 0, 0);
      await window.lab.step(DT, 120);
      res.fled = +sheep.g.position.distanceTo(before).toFixed(1);
      // de noche aparecen espectros entre 40 y 130 m; de día no
      p.ctl.position.set(region.plantations[1].x + 80, 40, region.plantations[1].z + 60);
      await window.lab.step(DT, 90);
      res.night = life.stats.wraiths;
      weather.state.day = true; await window.lab.step(DT, 30);
      res.day = life.wraiths.filter((w) => w.g.visible).length;
      res.mounts = life.mounts.map((m) => m.name);
      return res;
    });
  } finally {
    await lab.close();
  }
  t('hay caballos, perros, cabras y ovejas (los modelos de la rama godot)', ['caballo', 'perro', 'cabra', 'oveja'].every((k) => r.kinds[k] > 0), JSON.stringify(r.kinds));
  t('plantas por zona: más de 500 arbustos y pasto y más de 20 árboles retorcidos', r.stats.shrubs > 500 && r.stats.trees > 20, `${r.stats.shrubs} / ${r.stats.trees}`);
  t('nada verde: ninguna planta tiene color verde', r.green === 0, `${r.green}`);
  t('las ovejas se apartan si te acercás', r.fled > 4, `${r.fled} m`);
  t('de noche hay espectros de la bruma y de día no', r.night >= 2 && r.day === 0, `${r.night} de noche / ${r.day} de día`);
  t('las ashmounts Tyrian, Kalling y Faleast', r.mounts.join() === 'Tyrian,Kalling,Faleast');
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await lifeCheck()) ? 0 : 1);
