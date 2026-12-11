// F34: what her body sounds like on the ground: each foot that comes down (the one on screen, not a timer), the landing and the
// rustle of her clothes when she jumps, rolls or slides. Her foes' feet too, so you hear them come up from behind.
//   const steps = createFootsteps({ player, people: () => npcs, surface: (p) => 'stone' | 'dirt', play: sfx.play, ear });  each frame: steps.update()
import * as THREE from 'three';

const LIFT = 0.07, DOWN = 0.03;   // m over its lowest point: a foot that went above LIFT and comes back under DOWN has stepped
const FOES = { RANGE: 16, MAX: 4 };   // only the closest few

/** One walker: calls `step()` when either foot (height over the ground) comes down. */
export function createGait(step) {
  const feet = [{ low: 0.1, up: false }, { low: 0.1, up: false }];
  return {
    update(heights, grounded) {
      heights.forEach((h, i) => {
        const f = feet[i];
        f.low = Math.min(h, f.low + 0.0005);   // (its resting height: each model's ankle or toe sits at its own)
        if (!grounded) { f.up = false; return; }   // (the landing has its own sound)
        if (h > f.low + LIFT) f.up = true;
        else if (f.up && h < f.low + DOWN) { f.up = false; step(i); }
      });
    },
  };
}

export function createFootsteps({ player, people, surface, play, ear }) {
  const { ctl } = player, at = new THREE.Vector3();
  let grounded = true, vy = 0, rolling = false, sliding = false;
  const speed = () => Math.hypot(ctl.velocity.x, ctl.velocity.z);
  const mine = createGait(() => play('step', null, { surface: surface(ctl.position), weight: ctl.crouched ? 0 : THREE.MathUtils.clamp(speed() / 9, 0.1, 1) }));
  const foes = new Map();
  return {
    update() {
      const p = ctl.position, floor = ctl.onFloor && !ctl.swimming, j = player.man?.joints;
      const heights = ['Left', 'Right'].map((s) => (player.skin.on && player.skin.ready ? player.skin.bone(`${s}ToeBase`) : j[`ankle${s[0]}`]).y - p.y);
      mine.update(heights, floor && ctl.roll == null && !ctl.sliding && speed() > 0.4);
      if (floor && !grounded && vy < -2) play('land', null, { surface: surface(p), weight: THREE.MathUtils.clamp((-vy - 2) / 12, 0, 1) });
      if (!floor && grounded && ctl.velocity.y > 1) play('cloth', null, { weight: 0.5 });
      if ((ctl.roll != null) !== rolling) { rolling = !rolling; if (rolling) play('cloth', null, { weight: 1 }); }
      if (ctl.sliding !== sliding) { sliding = ctl.sliding; if (sliding) play('cloth', null, { weight: 0.8 }); }
      grounded = floor; vy = ctl.velocity.y;

      const near = people().filter((n) => !n.down && n.man && n.velocity).map((n) => [n.position.distanceTo(ear.position), n])
        .filter(([d]) => d < FOES.RANGE).sort((a, b) => a[0] - b[0]).slice(0, FOES.MAX).map(([, n]) => n);
      for (const n of foes.keys()) if (!near.includes(n)) foes.delete(n);
      for (const n of near) {
        if (!foes.has(n)) foes.set(n, createGait(() => play('step', at.copy(n.position).clone(), { surface: surface(n.position), weight: THREE.MathUtils.clamp(Math.hypot(n.velocity.x, n.velocity.z) / 7 + (n.mass > 150 ? 0.6 : 0), 0.2, 1.3), foe: true })));
        const k = n.man.joints;
        foes.get(n).update([k.ankleL.y - n.position.y, k.ankleR.y - n.position.y], Math.hypot(n.velocity.x, n.velocity.z) > 0.4);
      }
    },
  };
}
