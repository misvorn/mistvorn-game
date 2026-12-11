// L92: the mode that runs the challenges of F39 (design: docs/DESAFIOS.md, data: challenges.js, ghost: ghost.js).
// One challenge is a station of a level (?sala=metal-acero&desafio): the clock starts with her first key, winning or losing is
// read from the log (`won`, `lost`), losing starts it again by itself after RULES.FADE s and the best time, medal and ghost of
// each one stay in the browser. How it looks is G23: the hud only has to answer `hud.set(state)` (ui/challenge-hud.js).
//   const records = createRecords();   records.unlocked(c) · records.get(c) · records.submit(c, seconds, ghost) → { medal, best }
//   const mode = createChallengeMode({ level, challenge, player, vitals, records, hud });   every frame: mode.update(dt)
//   mode.state 'ready' | 'playing' | 'won' | 'lost' · mode.time · mode.ghostNow() → { x, y, z, yaw, pose } of her best try (not drawn yet)
import { CHALLENGES, MEDALS, RULES, lost, medal, stationOf, won } from './challenges.js';
import { createRecorder, ghostAt } from './ghost.js';

export const KEY = 'mistvorn.desafios';
const VERSION = 1;
/** The keys that are not play: the level's own (6 7 8 9 0), Escape and Enter. */
const NOT_PLAY = /^(Digit[6-90]|Escape|Enter|NumpadEnter|Tab|F\d+)$/;

/** The best of each challenge: { [id]: { best (s), medal, ghost } }. Winning one opens the next. */
export function createRecords(storage = globalThis.localStorage ?? null) {
  const read = () => { try { const d = JSON.parse(storage?.getItem(KEY) ?? 'null'); return d?.v === VERSION ? d.c : {}; } catch { return {}; } };
  const write = (c) => { try { storage?.setItem(KEY, JSON.stringify({ v: VERSION, c })); return true; } catch { return false; } };
  const api = {
    get: (c) => read()[c.id] ?? null,
    /** The first is always open; the others once the one before it has been won (any medal or none). */
    unlocked: (c) => { const i = CHALLENGES.indexOf(c); return i <= 0 || !!read()[CHALLENGES[i - 1].id]; },
    next: (c) => CHALLENGES[CHALLENGES.indexOf(c) + 1] ?? null,
    /** She won in `seconds`: keeps the better time (and its ghost). `best`: it is her record. */
    submit(c, seconds, ghost = null) {
      const all = read(), old = all[c.id], best = !old || seconds < old.best;
      if (best) all[c.id] = { best: +seconds.toFixed(2), medal: medal(c, seconds), ghost: c.ghost && ghost?.length ? ghost : null };
      write(all);
      return { medal: medal(c, seconds), best, record: all[c.id] };
    },
    clear: () => { try { storage?.removeItem(KEY); } catch { /* nothing to clear */ } },
  };
  return api;
}

/** The URL of a challenge (or of Luthadel when `c` is null). */
export const challengeUrl = (c, path = globalThis.location?.pathname ?? '/') => (c ? `${path}?sala=${c.id}&desafio=1` : path);

export function createChallengeMode({ level, challenge: c, player, vitals, records, hud = null, go = (url) => { location.href = url; } }) {
  const placed = stationOf(c).foes;   // (the bronze mixes its enemies in every try)
  if (c.foes) stationOf(c).foes = () => c.foes(placed);
  let state = 'ready', t = 0, wait = 0, keyed = false, rec = createRecorder(), outcome = null;
  const ghost = records.get(c)?.ghost ?? null;
  const set = (s, extra = {}) => { state = s; hud?.set({ state: s, time: t, challenge: c, ...extra }); };
  const lose = (why) => { if (state === 'lost') return; wait = RULES.FADE; set('lost', { why }); };

  // restarting (the key 8, dying or losing) leaves it ready again, with the clock at zero
  const restart = level.restart;
  level.restart = (...a) => { restart.apply(level, a); t = 0; wait = 0; keyed = false; rec = createRecorder(); outcome = null; set('ready'); };
  level.locked = true;   // (6 7 9: the station and the power are the challenge's)
  level.setPower(RULES.POWER); level.go(c.station);   // (restart: ready)

  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input, textarea') || e.ctrlKey || e.metaKey) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && state === 'won' && !e.repeat) go(challengeUrl(records.next(c)));
    else if (!e.repeat && !NOT_PLAY.test(e.code)) keyed = true;
  });

  return {
    challenge: c, records, hud,
    get state() { return state; },
    get time() { return t; },
    get outcome() { return outcome; },
    /** Her best try at this moment of this one (to draw it: G23). */
    ghostNow: () => (ghost && state !== 'won' ? ghostAt(ghost, t) : null),
    update(dt) {
      if (dt <= 0) return;
      if (state === 'lost') { wait -= dt; if (wait <= 0) level.restart(); return; }
      if (state === 'won') return;
      if (state === 'ready') { if (!keyed && !level.S.n('cast')) return; state = 'playing'; t = 0; }
      t += dt;
      const p = player.ctl;
      rec.add(t, p.position, player.look.y, p.crouched ? 2 : p.onFloor ? 0 : 1);
      if (vitals.dead) lose('Te mataron');
      else if (won(c, level.S)) {
        outcome = records.submit(c, t, rec.data);
        set('won', { ...outcome, next: records.next(c), medals: MEDALS });
      } else if (lost(c, level.S)) lose(c.why);
      else hud?.set({ state, time: t, challenge: c });
    },
  };
}
