// F34: the mist and the metal filaments of every power, as particles (three.quarks, MIT) instead of a ball with noise: wisps that
// turn, stretch, slow down in the air and fray. One batch per material, so many bursts are two draw calls.
//   const smoke = createSmoke(scene);  each frame: smoke.update(dt)
//   smoke.puff({ at, color, size, density, life, drift, spread, count, speed })   wisps thrown from a point (drift: m/s, the way they go)
//   smoke.ring({ at, radius, color, size, density, life, count })   a ring that runs along the floor
//   smoke.streaks({ at, dir, spread, speed, count, color, life, length, width })   bright filaments that shoot out
import * as THREE from 'three';
import { BatchedRenderer, ParticleSystem, ConeEmitter, CircleEmitter, IntervalValue, ConstantValue, ConstantColor, RenderMode, SizeOverLife, ColorOverLife,
  RotationOverLife, LimitSpeedOverLife, Noise, PiecewiseBezier, Bezier, Gradient, Vector3 as QV3, Vector4 as QV4 } from 'three.quarks';
import smokeUrl from './smoke.png?url';
import { paint } from '../paint.js';

const FORWARD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const curve = (a, b, c, d) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
const fade = (keys) => new ColorOverLife(new Gradient([[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]], keys));

export function createSmoke(scene) {
  const batch = new BatchedRenderer();
  batch.frustumCulled = false;
  scene.add(batch);
  const map = new THREE.TextureLoader().load(smokeUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  const wisp = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const c = document.createElement('canvas'); c.width = c.height = 64;   // (the filament: a soft dot, stretched by its speed)
  const g = c.getContext('2d'), soft = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  soft.addColorStop(0, '#fff'); soft.addColorStop(0.35, 'rgba(255,255,255,.55)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = soft; g.fillRect(0, 0, 64, 64);
  const glow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ink = glow.clone(); ink.blending = THREE.NormalBlending;   // (by day the haze is bright: light on it does not show, a dark line does)
  const tint = new THREE.Color();
  /** The mist has no light of its own: by night, a little darker (FG3: no longer read off the haze, which is now almost black). */
  const lit = () => (paint.halo.value > 0 ? 0.85 : 1);
  const inK = fade([[0, 0], [1, 0.08], [0.7, 0.45], [0, 1]]), quick = fade([[1, 0], [0.8, 0.4], [0, 1]]);

  function system(at, dir, o) {
    const ps = new ParticleSystem({ duration: 0.1, looping: false, autoDestroy: true, worldSpace: true, emissionOverTime: new ConstantValue(0), renderMode: RenderMode.BillBoard, ...o });
    ps.emitter.position.copy(at);
    if (dir.lengthSq() > 1e-6) ps.emitter.quaternion.setFromUnitVectors(FORWARD, tmp.copy(dir).normalize());
    scene.add(ps.emitter);
    ps.emitter.updateMatrixWorld(true);
    batch.addSystem(ps);
    return ps;
  }
  const tmp = new THREE.Vector3(), lifted = new THREE.Vector3();
  const wisps = (color, density, size, life, count) => ({
    material: wisp, uTileCount: 2, vTileCount: 2, startTileIndex: new IntervalValue(0, 4),
    startRotation: new IntervalValue(0, Math.PI * 2), startSize: new IntervalValue(size * 1.1, size * 2), startLife: new IntervalValue(life * 0.65, life * 1.15),
    startColor: (tint.setRGB(...color, THREE.SRGBColorSpace).multiplyScalar(lit() * (1.9 - 0.75 * Math.min((Math.max(...color) - Math.min(...color)) * 2.5, 1))), new ConstantColor(new QV4(tint.r, tint.g, tint.b, Math.min(density * 1.7, 1)))),
    emissionBursts: [{ time: 0, count: new ConstantValue(count), cycle: 1, interval: 0.01, probability: 1 }],
    behaviors: [inK, new SizeOverLife(curve(0.35, 0.95, 1.2, 1.35)), new RotationOverLife(new IntervalValue(-0.9, 0.9)), new LimitSpeedOverLife(new ConstantValue(0.35), 0.055), new Noise(new ConstantValue(0.5), new ConstantValue(0.35))],
  });

  return {
    puff({ at, color, size = 0.6, density = 0.5, life = 0.9, drift = null, spread = 0.5, count = 3, speed = null }) {
      const dir = drift ?? UP, v = speed ?? Math.max(dir.length(), 0.25);
      system(at, dir, { ...wisps(color, density, size, life, count), shape: new ConeEmitter({ radius: size * 0.22, angle: spread }), startSpeed: new IntervalValue(v * 0.55, v * 1.25) });
    },
    ring({ at, radius, color, size = 0.8, density = 0.5, life = 0.9, count = 18 }) {
      // half lies flat on the floor; the other half stands, small and lifted: a big standing one shows the floor cutting it
      const v = radius / life * 1.9, small = Math.min(size, 0.42), shape = () => new CircleEmitter({ radius: radius * 0.14, thickness: 0.5 }), startSpeed = new IntervalValue(v * 0.75, v * 1.15);
      system(at, UP, { ...wisps(color, density * 0.55, size * 1.6, life, Math.ceil(count * 0.7)), renderMode: RenderMode.HorizontalBillBoard, shape: shape(), startSpeed });
      system(lifted.copy(at).setY(at.y + small * 0.6), UP, { ...wisps(color, density, small, life, count), shape: shape(), startSpeed });
    },
    streaks({ at, dir, color, spread = 0.35, speed = 12, count = 14, life = 0.28, length = 0.9, width = 0.03 }) {
      for (const [material, k] of [[ink, 0.18], [glow, 2.2]]) {
      tint.setRGB(...color, THREE.SRGBColorSpace).multiplyScalar(k);
      system(at, dir, { material, renderMode: RenderMode.StretchedBillBoard, rendererEmitterSettings: { speedFactor: 0.02 * length, lengthFactor: 1 },
        shape: new ConeEmitter({ radius: 0.06, angle: spread }), startSpeed: new IntervalValue(speed * 0.5, speed * 1.3), startSize: new IntervalValue(width, width * 2.4), startLife: new IntervalValue(life * 0.5, life * 1.2),
        startColor: new ConstantColor(new QV4(tint.r, tint.g, tint.b, 1)),
        emissionBursts: [{ time: 0, count: new ConstantValue(count), cycle: 1, interval: 0.01, probability: 1 }],
        behaviors: [quick, new LimitSpeedOverLife(new ConstantValue(1.2), 0.12)] });
      }
    },
    update(dt) { batch.update(dt); },
    get systems() { return batch.systemToBatchIndex?.size ?? 0; },
  };
}
