// Lee los clips horneados (clips.json, ver tools/bake-clips.mjs): `addSample(nombre, u, peso, out)` suma a `out` la pose en
// la fracción `u` del clip (los lazos dan la vuelta), como [adelante, arriba, derecha] de cada articulación de JOINTS.
import data from './clips.json';

export const JOINTS = data.joints;
export const CLIPS = data.clips;
const LOOPS = ['walk', 'run', 'sprint', 'psprint', 'idle'];
export const POSE_SIZE = JOINTS.length * 3;

/** Suma la pose de `name` en `u`, pesada por `w`, a `out` (un array de POSE_SIZE). */
export function addSample(name, u, w, out) {
  const frames = CLIPS[name].frames, loop = LOOPS.includes(name), n = frames.length;
  const x = loop ? (((u % 1) + 1) % 1) * n : Math.min(Math.max(u, 0), 1) * (n - 1);
  const k = Math.min(Math.floor(x), n - 1), j = loop ? (k + 1) % n : Math.min(k + 1, n - 1), t = x - Math.floor(x);
  for (let i = 0; i < POSE_SIZE; i++) out[i] += w * (frames[k][i] + (frames[j][i] - frames[k][i]) * t);
}
