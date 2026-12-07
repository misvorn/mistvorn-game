// Baseline of Vin's movement on open ground, scenario by scenario: how long the body takes to answer, pose jumps,
// planted-foot skating and soles under the floor. It reports, it does not pass or fail.
//   npm run build && node tools/move-audit.mjs   (writes out/audit/move.json)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';
import { BONES, median, poseJumps } from './anim-measure.mjs';

const run = { x: 0, y: 1 }, sprint = { x: 0, y: 1, sprint: true }, still = { x: 0, y: 0 };
/** [name, [[input, frames], ...]]: the first segment settles, the rest is measured. */
const SCENARIOS = [
  ['idle to walk', [[still, 60], [{ x: 0, y: 1, walk: true }, 90]]],
  ['idle to run', [[still, 60], [run, 60]]],
  ['idle to sprint', [[still, 60], [sprint, 90]]],
  ['run release', [[run, 60], [still, 60]]],
  ['sprint release', [[sprint, 90], [still, 70]]],
  ['sprint reverse 180', [[sprint, 90], [{ x: 0, y: -1, sprint: true }, 70]]],
  ['run turn 90', [[run, 60], [{ x: 1, y: 0 }, 60]]],
  ['run diagonal flip', [[{ x: 1, y: 1 }, 60], [{ x: -1, y: 1 }, 60]]],
  ['crouch enter walk exit', [[still, 60], [{ x: 0, y: 0, crouch: true }, 30], [run, 60], [{ x: 0, y: 0, crouch: true }, 40]]],
  ['roll from run', [[run, 60], [{ x: 0, y: 1, roll: true }, 75]]],
  ['roll sideways from idle', [[still, 60], [{ x: 1, y: 0, roll: true }, 75]]],
  ['slide from sprint', [[{ x: 0, y: -1, sprint: true }, 40], [{ x: 0, y: -1, sprint: true, crouch: true }, 45]]],
  ['jump standing', [[still, 60], [{ x: 0, y: 0, jump: true }, 100]]],
  ['jump running', [[run, 60], [{ x: 0, y: 1, jump: true }, 100]]],
];

const lab = await openLab();
const results = [];
try {
  for (const [name, segments] of SCENARIOS) {
    const page = await lab.open('?capture&debug&skin=vin');
    await page.waitForFunction(() => window.game.player.skin.ready);
    const frames = await page.evaluate(async ({ segments, BONES }) => {
      const p = window.game.player, out = [];
      const toe = (n) => p.skin.bone(n).toArray();
      p.look.set(0, 0, 0);
      for (const [i, [input, n]] of segments.entries()) {
        p.drive = { ...input };
        for (let f = 0; f < n; f++) {
          await window.lab.step(1 / 60, 1);
          if (f === 0) Object.assign(p.drive, { jump: false, roll: false, crouch: false });   // presses, not holds
          if (i === 0) continue;
          const body = p.ctl.position;
          // Vin's own bones (probe() reports the stickman's)
          out.push({ ...p.probe(), bones: Object.fromEntries(BONES.map((b) => [b, toe(b)])), t: out.length / 60, move: p.skin.move, onFloor: p.ctl.onFloor, ground: p.ctl.groundAt(body.x, body.z),
            toes: [toe('LeftToeBase'), toe('RightToeBase')] });
        }
      }
      return out;
    }, { segments, BONES });
    await page.close();

    // how high a toe bone sits when its sole is on the floor: the low end of what is seen on the ground
    const heights = frames.filter((f) => f.onFloor).flatMap((f) => f.toes.map((t) => t[1] - f.ground)).sort((a, b) => a - b);
    const sole = Math.max(heights[Math.floor(heights.length * 0.1)] ?? 0, 0);
    const slides = [];
    let sunk = 0;
    frames.forEach((f, i) => {
      if (!i || !f.onFloor) return;
      f.toes.forEach((t, side) => {
        const was = frames[i - 1].toes[side], height = t[1] - f.ground;
        sunk = Math.max(sunk, sole - height);
        if (height < sole + 0.04 && was[1] - frames[i - 1].ground < sole + 0.04) slides.push(Math.hypot(t[0] - was[0], t[2] - was[2]) * 60);
      });
    });
    const rel = (f, b) => f.bones[b].map((v, k) => v - f.body[k]);
    const answered = frames.findIndex((f) => Object.keys(f.bones).some((b) => Math.hypot(...rel(f, b).map((v, k) => v - rel(frames[0], b)[k])) > 0.05));
    const jumps = poseJumps(frames);
    slides.sort((a, b) => a - b);
    results.push({ name, answerMs: answered < 0 ? null : Math.round(answered * 1000 / 60), poseJumps: jumps.length,
      worstJump: jumps.reduce((m, j) => Math.max(m, j.speed), 0), skateMedian: +median(slides).toFixed(2),
      skateP90: +(slides[Math.floor(slides.length * 0.9)] ?? 0).toFixed(2), soleUnderFloorCm: Math.round(sunk * 100),
      moves: [...new Set(frames.map((f) => f.move.replace(/#\d+/, '')))].join(' > '), jumps });
  }
  writeFileSync(fileURLToPath(new URL('move.json', outDir('audit'))), JSON.stringify(results, null, 1));
  console.table(results.map(({ jumps, moves, ...r }) => r));
  for (const r of results) console.log(`${r.name}: ${r.moves}`);
  if (lab.errors.length) console.log('errores', lab.errors.slice(0, 3));
} finally { await lab.close(); }
