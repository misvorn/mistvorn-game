// El cuerpo a cuerpo del jugador (L28), migrado de Godot tal como estaba (scripts/player/player.gd, rama `godot`: attack,
// _resolve_hit, take_hit, _update_block, _parry, _block_hit), con los puños (en la web no hay armas todavía).
// Clic izquierdo: golpe; pulsando a tiempo se encadena el combo de 4 (el último, el remate, da un paso y empuja lejos;
// los anteriores casi no empujan, para que el otro quede a tiro). Pega en un arco delante, hacia donde mirás. Crítico (×2
// de daño, ×1,5 de empuje): la suerte (5 %), un rival aturdido (después de un parry) o por la espalda.
// El botón de guardia mantenido (F32: el Lateral 1 del mouse, antes Ctrl; se elige en Opciones): guardia (caminás y no pegás); los golpes de frente hacen el 20 % y gastan resistencia; sin resistencia la
// guardia se rompe. Pulsarlo hasta 0,2 s antes del golpe: parry, sin daño, y el atacante queda aturdido 1,5 s.
//   const melee = createMelee({ player, vitals, targets: () => soldados, scene });
//   melee.attack() · melee.block(true|false) · melee.takeHit(impulso, daño, atacante, aDistancia) · cada cuadro: melee.update(dt)
import * as THREE from 'three';
import { HIT_FEEL } from './hit-feel.js';

// Godot: WEAPONS[0] (Puños) y lo de alrededor
export const MELEE = {
  DAMAGE: 8, KNOCKBACK: 4, REACH: 1.6, ARC: 1.2,
  /** [duración (s), × daño, × empuje] de cada golpe del combo; el último es el remate. */
  COMBO: [[0.45, 1.0, 1.0], [0.5, 1.1, 1.2], [0.55, 1.2, 1.2], [0.7, 1.7, 1.1]],
  COMBO_KNOCK: 0.25, COMBO_WINDOW: 0.45, FINISHER_STEP: 4,
  /** Cuándo llega el golpe, en fracción del gesto (en Godot salía del cuadro de impacto de la animación). */
  IMPACT_AT: 0.4,
  CRIT_CHANCE: 0.05, CRIT_MULT: 2, CRIT_KNOCK: 1.5,
  IFRAMES: 0.4, BLOCK_ARC: 1.2, BLOCK_DAMAGE: 0.2, BLOCK_STAMINA: 1.2, PARRY_WINDOW: 0.2, PARRY_STUN: 1.5,
  /** FL5 (hipótesis): el aguante. Un golpe de menos de LIGHT no te interrumpe (el remate sigue); de LIGHT a HEAVY te tambalea
   *  STAGGER s (y corta tu golpe, salvo el remate); de HEAVY para arriba (o de un pesado, el koloss, desde HEAVY_BIG) te tira. */
  POISE: { LIGHT: 12, HEAVY: 22, HEAVY_BIG: 14, STAGGER: 0.3 },
  /** FL5: qué ataques no se paran. 'slam' (el golpe en área del koloss) ni se para ni se bloquea, solo se esquiva; el 'lunge'
   *  rompe la guardia si no se esquiva (el parry a tiempo sí lo frena). */
  UNBLOCKABLE: ['slam'], BREAKS_GUARD: ['lunge'],
  // F34: a blow carries you to the one it goes for: from how far (m), where you stop and at most how fast (m/s)
  LUNGE: 3.2, LUNGE_STOP: 1.15, LUNGE_SPEED: 8,
};

export function createMelee({ player, vitals, targets = () => [], scene = null }) {
  const M = MELEE, ctl = player.ctl;
  let time = 0, combo = 0, comboWindow = 0, cd = 0, commit = 0, buffered = false, pending = null;
  let held = false, blockPressedAt = -Infinity, guardBroken = false, sinceDamage = 99;
  const to = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const events = [];

  /** Hacia dónde mira la cámara, en el plano. */
  const aim = (out) => out.set(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));

  const inArc = (npc, forward) => {
    to.subVectors(npc.position, ctl.position).setY(0);
    const d = to.length();
    return !npc.down && d <= M.REACH && (d <= 0.05 || forward.angleTo(to) <= M.ARC);
  };
  /** The one a blow lands on (F32: never more than one): the locked target if in reach and arc, else the nearest in the
   *  arc, ties by the smallest angle to where you hit. */
  function victim(forward) {
    const locked = melee.lockTarget();
    if (locked && inArc(locked, forward)) return locked;
    let best = null, bestD = Infinity, bestA = Infinity;
    for (const npc of targets()) {
      if (!inArc(npc, forward)) continue;
      const d = to.length(), a = d > 0.05 ? forward.angleTo(to) : 0;
      if (d < bestD - 1e-3 || (Math.abs(d - bestD) <= 1e-3 && a < bestA)) { best = npc; bestD = d; bestA = a; }
    }
    return best;
  }

  function resolveHit({ forward, damage, knockback, finisher }) {
    const npc = victim(forward);
    if (npc) {
      to.subVectors(npc.position, ctl.position).setY(0);
      if (to.lengthSq() < 1e-6) to.copy(forward);
      to.normalize();
      const behind = npc.heading && npc.heading.dot(to) > 0.4;   // te da la espalda: mira hacia donde lo empujás
      const crit = Math.random() < M.CRIT_CHANCE + melee.critBonus() || npc.stunned || npc.soothed || behind;   // (L84: al dormido por el latón, el primer golpe le pega más)
      npc.takeHit(to.clone().multiplyScalar(knockback * (crit ? M.CRIT_KNOCK : 1)), damage * (crit ? M.CRIT_MULT : 1), 'player', 'melee');
      const guarded = npc.attack?.kind === 'block';   // (FL4: on his guard he takes it on the spear; F32: read after, a block starts in takeHit)
      if (crit) {
        npc.stun(0, ctl.position);   // el crítico lo saca del aturdimiento y lo tira para atrás
        popup(npc.position.clone().setY(npc.position.y + npc.height + 0.5), '¡Crítico!', '#ffd95a');
      }
      events.push({ type: 'hit', npc, damage: damage * (crit ? M.CRIT_MULT : 1), crit, finisher, guarded, behind: !!behind });
      melee.onHit?.(npc);   // L79: Frenesí cuenta los golpes seguidos
      // F30: the weight of it: both bodies hold an instant, the camera kicks the way the blow goes, a finisher punches the FOV
      const kind = guarded ? 'guarded' : crit ? 'crit' : finisher ? 'finisher' : 'light';
      player.hitstop?.(HIT_FEEL.STOP[kind]); npc.hitstop?.(HIT_FEEL.STOP[kind]);
      player.kick?.(...HIT_FEEL.KICK[kind === 'light' ? 'dealt' : kind], to);
      if (finisher && !guarded) player.punch?.(...HIT_FEEL.PUNCH);
    }
  }

  /** F30: a blow turns to the nearest standing target within HIT_FEEL.SNAP of where you aim and M.LUNGE (F34: `prey`). */
  let prey = null;
  function snap(forward) {
    prey = null;
    const locked = melee.lockTarget();   // F31: locked on, every blow goes to him
    if (locked && !locked.down && to.subVectors(locked.position, ctl.position).setY(0).lengthSq() > 1e-4) {
      if (to.length() <= M.LUNGE) prey = locked;
      return forward.copy(to).normalize();
    }
    let best = null, bestD = M.LUNGE;
    for (const npc of targets()) {
      if (npc.down) continue;
      to.subVectors(npc.position, ctl.position).setY(0);
      const d = to.length();
      if (d < bestD && d > 0.05 && forward.angleTo(to) <= HIT_FEEL.SNAP) { bestD = d; best = npc; }
    }
    prey = best;
    return best ? forward.subVectors(best.position, ctl.position).setY(0).normalize() : forward;
  }

  function cancel() { pending = null; commit = 0; cd = 0; buffered = false; }

  // un texto que sube y se apaga (Fx.popup de Godot): críticos, parry, guardia rota
  const popups = [];
  function popup(at, text, color) {
    if (!scene) return;
    for (const p of popups) if (p.text === text) p.t = Math.max(p.t, 1.2);   // (F34: the same word again takes the place of the last one, not a pile)
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(text, 128, 32);
    g.fillStyle = color; g.fillText(text, 128, 32);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    s.scale.set(1.4, 0.35, 1); s.renderOrder = 20; s.position.copy(at); scene.add(s);
    popups.push({ s, text, t: 0 });
  }

  const melee = {
    events,
    /** L31: si algo desvía el golpe (el Escudo de monedas): (atacante) => true. */
    deflect: null,
    /** F31: el enemigo fijado (lock-on.js) o null. */
    lockTarget: () => null,
    /** L33: la fuerza del peltre para el golpe (Golpe reforzado; 0 sin él) y lo que multiplica la Furia. */
    pewter: () => 0,
    fury: () => 1,
    /** L79: velocidad de ataque extra (Frenesí; 1 = normal), si hay una ventana de contragolpe abierta (Contragolpe) y qué hacer al hacer parry o pegar. */
    haste: () => 1,
    riposting: () => false,
    onParry: null, onHit: null,
    /** L34: más probabilidad de crítico (el Foco, +0,25) y la Mente despejada (casi no te empujan; la guardia no se rompe). */
    critBonus: () => 0,
    steady: () => false,
    /** L30: enardecido (el cinc de un Encendedor): pegás ×1,15 y recibís ×1,25. */
    rioted: () => false,
    /** Guardia arriba (su botón mantenido, en el suelo, sin rodar ni estar roto). */
    get blocking() { return held && !guardBroken && ctl.onFloor && !ctl.roll && !vitals.dead && !player.down; },
    get attacking() { return commit > 0 || cd > 0; },
    get combo() { return combo; },
    /** Clic izquierdo: el golpe siguiente del combo (o lo deja pedido si todavía está en el anterior). */
    attack() {
      if (vitals.dead || player.down || melee.blocking) return false;   // (L48: caído no pega)
      if (cd > 0 || commit > 0) { buffered = cd < 0.3; return false; }
      if (!vitals.spend('attack')) return false;
      combo = comboWindow > 0 ? (combo + 1) % M.COMBO.length : 0;
      const [base, dmgMult, knockMult] = M.COMBO[combo];
      const pw = melee.pewter(), duration = base / (1 + 0.5 * pw) / melee.haste();   // con peltre, más rápido
      const finisher = combo === M.COMBO.length - 1;
      const impact = duration * M.IMPACT_AT;
      cd = Math.max(impact + 0.1, duration * 0.6);   // encadenar se puede pasado el impacto, sin esperar la recuperación
      commit = impact;
      comboWindow = duration + M.COMBO_WINDOW;
      const forward = snap(aim(new THREE.Vector3()));
      if (finisher && ctl.onFloor) { ctl.velocity.x = forward.x * M.FINISHER_STEP; ctl.velocity.z = forward.z * M.FINISHER_STEP; }
      player.gesture('strike', ctl.position.clone().addScaledVector(forward, 2).setY(ctl.position.y + 1.2), null, duration, combo);
      pending = { t: impact, prey, forward, finisher, damage: M.DAMAGE * dmgMult * (1 + 0.75 * pw) * melee.fury() * (melee.rioted() ? 1.15 : 1),
        knockback: M.KNOCKBACK * knockMult * (1 + pw) * (finisher ? 1 : M.COMBO_KNOCK) };
      events.push({ type: 'swing', combo, finisher });
      return true;
    },
    /** El botón de guardia apretado (true) o soltado (false). Apretarlo abre la ventana del parry. */
    block(down) {
      if (down && !held) blockPressedAt = time;
      held = down;
      if (!down) guardBroken = false;
      if (melee.blocking) cancel();
    },
    /** Un golpe cuerpo a cuerpo que te llega (take_hit): parry, guardia o entero. FL4: devuelve qué pasó ('parry',
     *  'blocked', 'deflected', 'hurt') o null si no entró (muerto o en el respiro tras un daño). */
    takeHit(impulse, damage, attacker = null, ranged = false) {
      if (vitals.dead || sinceDamage < M.IFRAMES) return null;
      if (attacker?.disheartened) damage *= 0.6;   // L29: un desalentado pega menos
      if (melee.rioted()) damage *= 1.25;   // L30: enardecido por un Encendedor
      const kind = attacker?.attack?.kind;
      const facing = attacker && !ranged && !M.UNBLOCKABLE.includes(kind) && (to.subVectors(attacker.position, ctl.position).setY(0).length() < 0.1 || aim(fwd).angleTo(to) <= M.BLOCK_ARC);
      if (facing) {
        if (time - blockPressedAt <= M.PARRY_WINDOW || melee.riposting()) {
          blockPressedAt = -Infinity;   // un parry por pulsación
          attacker.stun?.(M.PARRY_STUN, ctl.position);
          popup(ctl.position.clone().setY(ctl.position.y + 2.4), '¡Parry!', '#ffd966');
          events.push({ type: 'parry', attacker });
          melee.onParry?.(attacker);   // L79: el Contragolpe contraataca
          player.guard?.('parry');   // (F32: her deflection)
          player.hitstop?.(HIT_FEEL.STOP.parry); attacker.hitstop?.(HIT_FEEL.STOP.parry); player.kick?.(...HIT_FEEL.KICK.guarded);
          return 'parry';
        }
        if (melee.blocking && !M.BREAKS_GUARD.includes(kind)) {
          if (vitals.spend('block', damage * M.BLOCK_STAMINA) || melee.steady()) {
            ctl.velocity.addScaledVector(impulse, 0.3);
            vitals.hurt(damage * M.BLOCK_DAMAGE);
            sinceDamage = 0;
            events.push({ type: 'blocked', attacker, damage: damage * M.BLOCK_DAMAGE });
            player.guard?.('blocked');   // (F32: the blow on her guard)
            player.hitstop?.(HIT_FEEL.STOP.guarded); attacker?.hitstop?.(HIT_FEEL.STOP.guarded); player.kick?.(...HIT_FEEL.KICK.guarded, impulse);
            return 'blocked';
          }
          guardBroken = true;   // sin resistencia: la guardia cede y el golpe entra entero
          popup(ctl.position.clone().setY(ctl.position.y + 2.4), 'Guardia rota', '#e8e8e8');
        }
      }
      if (!ranged && melee.deflect?.(attacker)) {   // L31: el Escudo de monedas lo desvía, sin daño ni empuje
        popup(ctl.position.clone().setY(ctl.position.y + 2.4), '¡Bloqueado!', '#c8d6e5');
        events.push({ type: 'deflected', attacker });
        return 'deflected';
      }
      if (melee.steady()) impulse = impulse.clone().multiplyScalar(0.3);
      ctl.velocity.add(impulse).addScaledVector(up, impulse.length() * 0.2);
      if (facing && M.BREAKS_GUARD.includes(kind) && melee.blocking) {   // (el lunge rompió la guardia que tenías)
        guardBroken = true;
        popup(ctl.position.clone().setY(ctl.position.y + 2.4), 'Guardia rota', '#e8e8e8');
      }
      const P = M.POISE, heavy = damage >= P.HEAVY || (attacker?.heavy && damage >= P.HEAVY_BIG);
      if (heavy) { cancel(); ctl.knockDown?.(); }
      else if (damage >= P.LIGHT || guardBroken) { if (!pending?.finisher) cancel(); ctl.stagger?.(P.STAGGER); }
      vitals.hurt(damage);
      sinceDamage = 0;
      events.push({ type: 'hurt', attacker, damage, broke: guardBroken });
      player.kick?.(...HIT_FEEL.KICK.hurt, impulse); attacker?.hitstop?.(HIT_FEEL.STOP.light);
      return 'hurt';
    },
    update(dt) {
      time += dt; sinceDamage += dt;
      player.blocking = melee.blocking;
      if (player.down && (pending || buffered)) cancel();   // L48: el golpe que tiraba se corta al caer
      cd = Math.max(cd - dt, 0); commit = Math.max(commit - dt, 0); comboWindow = Math.max(comboWindow - dt, 0);
      if (pending?.prey && !pending.prey.down && ctl.onFloor) {   // F34: she closes in as the blow flies, and it follows him
        to.subVectors(pending.prey.position, ctl.position).setY(0);
        const d = to.length();
        if (d > 0.05 && d < M.LUNGE + 1) pending.forward.copy(to).divideScalar(d);
        const v = Math.min((d - M.LUNGE_STOP) / Math.max(pending.t, dt), M.LUNGE_SPEED);
        if (v > 0) { ctl.velocity.x = pending.forward.x * v; ctl.velocity.z = pending.forward.z * v; }
      }
      if (pending && (pending.t -= dt) <= 0) { const p = pending; pending = null; if (!vitals.dead) resolveHit(p); }
      if (buffered && cd <= 0 && commit <= 0) { buffered = false; melee.attack(); }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.t += dt; p.s.position.y += 0.8 * dt; p.s.material.opacity = 1 - Math.max(p.t - 0.6, 0) / 0.6;
        if (p.t >= 1.2) { scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); popups.splice(i, 1); }
      }
    },
  };
  return melee;
}
