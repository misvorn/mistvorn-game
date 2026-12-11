// F39: her best try, to run against it. Keeps where she was RATE times per second and gives it back smooth; it draws nothing.
//   const run = createRecorder();   every frame: run.add(seconds, position, yaw, pose)   at the end: save(run.data)
//   ghostAt(data, seconds) → { x, y, z, yaw, pose } or null when it is over       (data: plain numbers, ready for JSON)
/** Ten per second is enough: between two points she moves less than 1 m running. */
export const RATE = 10;
/** Longer than this (s) is not worth a ghost: stops keeping. */
export const LONGEST = 120;
const STRIDE = 5, CM = 100;

export function createRecorder() {
  const data = [];
  return {
    data,
    /** pose: 0 on foot, 1 in the air, 2 crouched. */
    add(t, p, yaw, pose = 0) {
      while (data.length / STRIDE <= t * RATE && data.length < LONGEST * RATE * STRIDE) {
        data.push(Math.round(p.x * CM), Math.round(p.y * CM), Math.round(p.z * CM), Math.round(yaw * CM), pose);
      }
    },
  };
}

export function ghostAt(data, t) {
  const last = data.length / STRIDE - 1, at = t * RATE;
  if (last < 0 || at > last) return null;
  const i = Math.floor(at), a = i * STRIDE, b = Math.min(i + 1, last) * STRIDE, k = at - i;
  const mix = (n) => (data[a + n] + (data[b + n] - data[a + n]) * k) / CM;
  const turn = (data[b + 3] - data[a + 3]) / CM;   // (the short way round)
  return { x: mix(0), y: mix(1), z: mix(2), yaw: data[a + 3] / CM + Math.atan2(Math.sin(turn), Math.cos(turn)) * k, pose: data[a + 4] };
}
