// El alomántico enemigo (L30): en el juego sin pantalla, con los nueve tipos (?alomanticos=todos) y de a uno por vez
// cerca (los demás, lejos). Cada uno quema lo suyo (el bronce del jugador lo siente; el Humeador lo tapa con su cobre);
// el Violento aviva el peltre y pega 19,8 (11 × 1,8); el Lanzamonedas te dispara monedas de su bolsa (no de la tuya) y,
// de cerca, se aleja saltando con acero; el Atraedor te tira hacia él; el Nacido de la bruma recibe menos con el
// peltre; el Aplacador no te deja avivar y el Encendedor te enardece (el cobre te protege); lejos no te ve, pero si
// le pegás pelea.
// Uso: node tools/allomancer-check.mjs (después de npm run build). Escribe out/alomantico/alomantico.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function allomancerCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=0&alomanticos=todos');
    r = await page.evaluate(async () => {
      const { player: p, terrain, allomancers, melee, metals, coins, senses, camera } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const flat = (a) => +Math.hypot(a.position.x - p.ctl.position.x, a.position.z - p.ctl.position.z).toFixed(2);
      const hurts = (from) => melee.events.filter((e) => e.type === 'hurt' && e.attacker === from).map((e) => +e.damage.toFixed(1));
      const by = (k) => allomancers.find((a) => a.kind === k);
      // el jugador quieto en (0, 90) mirando a -z; `kind` a `d` m delante y los demás lejos, cada uno en su lugar
      const only = async (kind, d) => {
        metals.stopAll(); melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        allomancers.forEach((a, i) => {
          const [x, z] = a.kind === kind ? [0, 90 - d] : [300 + i * 40, 400];
          a.revive(); a.position.set(x, terrain.heightAt(x, z), z); a.velocity.set(0, 0, 0); a.stun(0.05);
        });
        await step(5);
        melee.events.length = 0; coins.events.length = 0;
      };

      // 1: cada uno quema lo suyo (los de pelea, al pelear: se ve en cada caso); el bronce siente al Lanzamonedas pero no al Humeador ni a quien está en su nube
      await only('lanzamonedas', 12);
      await step(60);
      res.quema = Object.fromEntries(allomancers.map((a) => [a.kind, a.burning.join(',')]));
      metals.setState('bronze', 1); await step(30);
      res.bronce = { solo: senses.felt.filter((x) => x.kind).map((x) => x.kind) };
      by('humeador').position.set(2, terrain.heightAt(2, 78), 78);
      await step(30);
      res.bronce.conHumeador = senses.felt.filter((x) => x.kind).map((x) => x.kind);
      metals.stopAll();

      // 2: el Violento aviva el peltre de cerca y pega 11 × (1 + 0,4 × 2) = 19,8
      await only('violento', 8);
      await step(60 * 4);
      res.violento = { golpes: hurts(by('violento')), peltre: by('violento').allomancy.strength('pewter') };

      // 3: el Lanzamonedas dispara monedas de su bolsa que te pegan; de cerca se aleja saltando con acero
      await only('lanzamonedas', 16);
      const held = coins.held;
      await step(60 * 4);
      res.lanzamonedas = { monedas: coins.events.filter((e) => e.type === 'hitBody' && e.body.isPlayer).length, golpes: hurts(by('lanzamonedas')).length,
        bolsa: coins.held - held };
      await only('lanzamonedas', 3);
      let alto = 0;
      for (let i = 0; i < 60; i++) { await step(1); const a = by('lanzamonedas'); alto = Math.max(alto, a.position.y - terrain.heightAt(a.position.x, a.position.z)); }
      res.lanzamonedas.salto = { alto: +alto.toFixed(2), lejos: flat(by('lanzamonedas')) };

      // 4: el Atraedor (L53) ya no te tira hacia él aunque lleves monedas: te persigue él
      await only('atraedor', 15);
      const d0 = flat(by('atraedor')), at0 = p.ctl.position.clone(); await step(70);
      res.atraedor = { antes: d0, despues: flat(by('atraedor')), teMovio: +Math.hypot(p.ctl.position.x - at0.x, p.ctl.position.z - at0.z).toFixed(2) };

      // 5: el Nacido de la bruma pelea con peltre: un golpe de 10 le saca 10 / (1 + 0,6 × peltre)
      await only('nacido', 10);
      await step(30);
      const n = by('nacido'), pw = n.allomancy.strength('pewter'), h0 = n.health;
      n.takeHit(new V(0, 0, 0), 10, 'player');
      res.nacido = { peltre: pw, recibe: +(h0 - n.health).toFixed(2) };

      // 6: el Aplacador no te deja avivar y el Encendedor te enardece; con cobre, nada
      await only('aplacador', 12);
      await step(60);
      res.emociones = { aplacado: metals.flareBlocked };
      await only('encendedor', 12);
      await step(60);
      res.emociones.enardecido = metals.rioted;
      await step(150);
      metals.setState('copper', 1);
      await step(60 * 3);
      res.emociones.conCobre = metals.rioted;
      metals.stopAll();

      // 7: lejos (100 m) no te ve; si le pegás, pelea
      await only('violento', 100);
      await step(60);
      res.lejos = { antes: by('violento').mode() };
      by('violento').takeHit(new V(0, 0, 0), 1, 'player');
      await step(5);
      res.lejos.despues = by('violento').mode();
      return res;
    });
    const q = r.quema;
    t(`cada uno quema lo suyo, aun sin pelear (${JSON.stringify(q)})`, q.lanzamonedas.includes('steel') && q.humeador === 'copper'
      && q.buscador === 'bronze' && q.ojo === 'tin' && /tin/.test(q.nacido) && /bronze/.test(q.nacido));
    t(`el bronce siente al Lanzamonedas, no al Humeador ni a quien tapa su nube (${JSON.stringify(r.bronce)})`, JSON.stringify(r.bronce.solo) === '["lanzamonedas"]' && r.bronce.conHumeador.length === 0);
    t(`el Violento aviva el peltre y pega 19,8 (${JSON.stringify(r.violento)})`, r.violento.peltre >= 1 && r.violento.golpes.length > 0 && r.violento.golpes.every((x) => Math.abs(x - 19.8) < 0.01));
    t(`el Lanzamonedas te pega con monedas de su bolsa y de cerca salta (${JSON.stringify(r.lanzamonedas)})`,
      r.lanzamonedas.monedas >= 2 && r.lanzamonedas.golpes >= 2 && r.lanzamonedas.bolsa >= 0 && r.lanzamonedas.salto.alto > 0.5 && r.lanzamonedas.salto.lejos > 5);
    t(`L53: el Atraedor no te mueve, se te acerca él (${JSON.stringify(r.atraedor)})`, r.atraedor.teMovio < 0.5 && r.atraedor.antes - r.atraedor.despues > 3);
    t(`el Nacido de la bruma recibe menos con el peltre (${JSON.stringify(r.nacido)})`, r.nacido.peltre >= 1 && Math.abs(r.nacido.recibe - 10 / (1 + 0.6 * r.nacido.peltre)) < 0.01);
    t(`el Aplacador no te deja avivar, el Encendedor te enardece y el cobre te protege (${JSON.stringify(r.emociones)})`,
      r.emociones.aplacado && r.emociones.enardecido && !r.emociones.conCobre);
    t(`lejos no te ve; si le pegás, pelea (${JSON.stringify(r.lejos)})`, r.lejos.antes === 'wander' && r.lejos.despues === 'fight');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('alomantico.json', outDir('alomantico')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`alomántico enemigo: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await allomancerCheck()) ? 0 : 1);
