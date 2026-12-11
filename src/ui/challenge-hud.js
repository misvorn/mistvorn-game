// L92: the screen of a challenge, the least that works: the clock at the top, why she lost (0,35 s, then it starts again) and, on
// winning, the time and the medal with what to press. G23 (Gabi) makes it nice: she only has to answer `set(info)`.
//   const hud = createChallengeHud();   hud.set({ state: 'ready' | 'playing' | 'lost' | 'won', time, challenge, why?, medal?, best?, record?, next? })
const CSS = `
.ch{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9;text-align:center;font:13px system-ui,sans-serif;
  color:#f0e6d8;text-shadow:0 1px 3px #000;pointer-events:none;max-width:min(560px,90vw)}
.ch-text{opacity:.85}
.ch-clock{font:600 26px ui-monospace,Consolas,monospace;letter-spacing:.04em}
.ch-clock.ready{opacity:.5}
.ch-msg{margin-top:6px;font-size:15px}
.ch-msg.lost{color:#ff8a78}
.ch-msg small{display:block;opacity:.75;font-size:12px;margin-top:2px}
.ch-msg.won b{color:#e8c890}
`;
const NAMES = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce' };
const seconds = (t) => t.toFixed(1);

export function createChallengeHud() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.className = 'ch';
  el.innerHTML = '<div class="ch-text"></div><div class="ch-clock ready">0.0</div><div class="ch-msg"></div>';
  document.body.appendChild(el);
  const [text, clock, msg] = el.children;
  return {
    root: el,
    set({ state, time = 0, challenge, why, medal = null, best = false, record = null, next = null }) {
      text.textContent = challenge?.text ?? '';
      clock.textContent = seconds(time); clock.className = `ch-clock ${state}`;
      if (state === 'lost') { msg.className = 'ch-msg lost'; msg.textContent = why ?? ''; }
      else if (state === 'won') {
        msg.className = 'ch-msg won';
        msg.innerHTML = `<b>${medal ? NAMES[medal] : 'Hecho'}</b> · ${seconds(time)} s${best ? ' · récord' : record ? ` · mejor ${seconds(record.best)} s` : ''}`
          + `<small>8 otra vez · ${next ? 'Enter el siguiente' : 'Enter vuelve a Luthadel'}</small>`;
      } else if (state === 'ready') { msg.className = 'ch-msg'; msg.textContent = challenge?.teaches ?? ''; }
      else msg.textContent = '';
    },
  };
}
