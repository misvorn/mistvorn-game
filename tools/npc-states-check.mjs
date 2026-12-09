// Los estados de los NPC (L29): en el juego sin pantalla, con dos soldados (?soldados=2). Enardecido (te ve a 24 m, te
// pega sin provocarlo y recibe +25 %), aplacado (no te pega aunque lo hayas provocado; un golpe lo despierta),
// desalentado (pega un 40 % menos y anda más lento), huyendo, domado (pelea por vos contra el que esté peleando, o te
// sigue), te perdió de vista (se queda quieto) y el cinc y el latón del jugador (emotions.gd): quemando, al de la mira;
// avivando, a todos en un cono; latón avivado con poca vida, se rinde. Y el cartel de cada estado.
// Uso: node tools/npc-states-check.mjs (después de npm run build). Escribe out/estados/estados.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function npcStatesCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    r = await page.evaluate(async () => {
      const { player: p, terrain, soldiers, melee, metals, camera } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor, [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      const flat = (s, q = p.ctl.position) => +Math.hypot(s.position.x - q.x, s.position.z - q.z).toFixed(2);
      const hurts = (from) => melee.events.filter((e) => e.type === 'hurt' && e.attacker === from).map((e) => +e.damage.toFixed(1));
      // el jugador en (0, 90) mirando a -z; A a `dA` m delante y B a un costado, lejos
      const put = async (dA = 6, bx = 30, bz = 90) => {
        metals.stopAll(); melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        for (const [s, x, z] of [[A, 0, 90 - dA], [B, bx, bz]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        await step(5);
        melee.events.length = 0;
      };
      const provoke = (s) => s.takeHit(new V(0, 0, 0), 0.001, 'player');

      // 1: enardecido: a 20 m te ve, viene y te pega sin provocarlo; recibe ×1,25
      await put(20);
      res.enardecido = { usa: A.riot(30), estado: A.state };
      await step(60 * 8);
      res.enardecido.persigue = A.mode(); res.enardecido.golpes = hurts(A);
      const h0 = A.health; A.takeHit(new V(0, 0, 0), 10, 'player');
      res.enardecido.recibe = +(h0 - A.health).toFixed(2);

      // 2: aplacado: provocado y a 2 m, no te pega en 5 s; un golpe lo despierta
      await put(2.5);
      provoke(A); res.aplacado = { usa: A.soothe(30), estado: A.state };
      await step(60 * 5);
      res.aplacado.golpes = hurts(A).length; res.aplacado.modo = A.mode();
      provoke(A);
      res.aplacado.despierta = !A.soothed;

      // 3: desalentado: provocado, te pega 7,2 (12 × 0,6); huyendo, corre al 60 %
      await put(2.5);
      provoke(A); A.dishearten(30);
      res.desalentado = { estado: A.state };
      await step(60 * 4);
      res.desalentado.golpes = hurts(A);
      const speed = async () => { A.panic(4, p.ctl.position); await step(90); return +Math.hypot(A.velocity.x, A.velocity.z).toFixed(2); };
      res.desalentado.velocidad = await speed();
      await put(2.5);
      res.huye = { velocidad: await speed(), estado: A.state };
      await step(30);
      res.huye.lejos = flat(A);
      await step(60 * 3);
      res.huye.seLePasa = !A.panicked;

      // 4: domado: B (en pelea) a 6 m; A va y le pega 12; sin enemigos, te sigue hasta ~3 m
      await put(10, 5, 87);
      const owner = { position: p.ctl.position };
      res.domado = { usa: A.tame(30, owner), estado: A.state };
      B.markCombat(); B.stun(30);
      const hb = B.health;
      await step(60 * 5);
      res.domado.pegaAlOtro = +(hb - B.health).toFixed(1);
      B.position.set(80, terrain.heightAt(80, 90), 90);
      p.ctl.position.set(0, terrain.heightAt(0, 75), 75);
      await step(60 * 6);
      res.domado.teSigue = flat(A); res.domado.golpesATi = hurts(A).length;

      // 5: te perdió de vista: provocado y enardecido, se queda quieto y no te pega
      await put(8);
      provoke(A); A.riot(30); A.loseTrack(5);
      res.perdido = { estado: A.state };
      await step(60 * 4);
      res.perdido.distancia = flat(A); res.perdido.golpes = hurts(A).length;

      // 6: cinc y latón del jugador: quemando cinc, al de la mira; avivando latón, a los dos del cono; con poca vida, se rinde
      await put(8, 2, 84);
      const aim = A.position.clone().setY(A.position.y + 1);
      for (let i = 0; i < 4; i++) { const d = aim.clone().sub(camera.position); p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); await step(1); }
      metals.setState('zinc', 1); await step(10);
      res.metales = { cinc: [A.rioted, B.rioted] };
      metals.stopAll(); A.revive(); B.revive(); await step(2);
      metals.setState('brass', 2); await step(10);
      res.metales.laton = [A.soothed, B.soothed];
      A.health = A.maxHealth * 0.2; await step(5);
      res.metales.rendido = A.surrendered && A.state;
      metals.stopAll();
      return res;
    });
    const e = r.enardecido, a = r.aplacado, d = r.desalentado, h = r.huye, m = r.domado;
    t(`enardecido: te ve a 20 m, te pega sin provocarlo (FL4: 10, 12 o 14 según el ataque) y recibe ×1,25 (${JSON.stringify(e)})`,
      e.usa && e.estado === 'rioted' && e.persigue === 'chase' && e.golpes.length > 0 && [10, 12, 14].includes(e.golpes[0]) && e.recibe === 12.5);
    t(`aplacado: provocado no pega, y un golpe lo despierta (${JSON.stringify(a)})`, a.usa && a.estado === 'soothed' && a.golpes === 0 && a.despierta);
    t(`desalentado: pega el 60 % (FL4: 6, 7,2 u 8,4 según el ataque) y corre al 60 % (${JSON.stringify(d)}, sin: ${h.velocidad})`,
      d.estado === 'disheartened' && d.golpes.length > 0 && d.golpes.every((x) => [6, 7.2, 8.4].some((y) => Math.abs(x - y) < 0.01)) && Math.abs(d.velocidad / h.velocidad - 0.6) < 0.05);
    t(`huye: corre lejos y se le pasa (${JSON.stringify(h)})`, h.estado === 'panicked' && h.velocidad > 4 && h.lejos > 6 && h.seLePasa);
    t(`domado: le pega al que pelea y te sigue sin pegarte (${JSON.stringify(m)})`,
      m.usa && m.estado === 'tamed' && m.pegaAlOtro >= 12 && m.teSigue < 4.5 && m.golpesATi === 0);
    t(`te perdió de vista: quieto y sin pegar (${JSON.stringify(r.perdido)})`, r.perdido.estado === 'lost' && r.perdido.distancia > 6 && r.perdido.golpes === 0);
    t(`cinc y latón: al de la mira; avivando, al cono; con poca vida se rinde (${JSON.stringify(r.metales)})`,
      JSON.stringify(r.metales.cinc) === '[true,false]' && JSON.stringify(r.metales.laton) === '[true,true]' && r.metales.rendido === 'surrendered');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('estados.json', outDir('estados')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`estados de los NPC: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await npcStatesCheck()) ? 0 : 1);
