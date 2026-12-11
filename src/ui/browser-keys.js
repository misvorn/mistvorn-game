// Keeps the game's keys away from the browser while playing (F8).
//   guardBrowserKeys(canvas)
// Clicking to play also goes fullscreen: only there Chrome and Edge let a page keep Ctrl+W, Ctrl+T and Ctrl+N (Keyboard
// Lock API). Esc is locked too, so one press opens the menu without leaving fullscreen (holding it still leaves, the
// browser's own way out). Other browsers get a "leave the page?" prompt, and so does Alt+F4 (F37): Alt is crouch and F4 is tin.
// The corner button and O go in and out; whoever leaves that way is not put back by clicking to play (F26).
const LOCKED = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`),
  ...'0123456789'.split('').map((n) => `Digit${n}`),
  ...Array.from({ length: 10 }, (_, i) => `F${i + 1}`),
  'Escape', 'Tab', 'Space', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
];

export function guardBrowserKeys(canvas) {
  const playing = () => document.pointerLockElement === canvas;
  let combo = false;   // Ctrl or Alt is down: closing now is a shortcut pressed by mistake
  addEventListener('keydown', (e) => {
    combo = e.ctrlKey || e.altKey;
    if (playing() && e.code !== 'F11' && e.code !== 'F12') e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { combo = e.ctrlKey || e.altKey; }, true);
  addEventListener('beforeunload', (e) => { if (playing() && combo) e.preventDefault(); });
  const CHOICE = 'mistborn.fullscreen';
  const wanted = () => localStorage.getItem(CHOICE) !== 'off';
  const enter = async () => {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.().catch(() => {});
    navigator.keyboard?.lock?.(LOCKED).catch(() => {});
  };
  const toggle = () => {
    const leaving = !!document.fullscreenElement;
    localStorage.setItem(CHOICE, leaving ? 'off' : 'on');
    if (leaving) document.exitFullscreen?.().catch(() => {}); else enter();
  };
  canvas.addEventListener('click', () => { if (wanted()) enter(); });
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyO' && !e.repeat && !e.ctrlKey && !e.target.matches?.('input, textarea')) {
      // changing fullscreen frees the mouse: take it back, so O does not stop the game
      if (playing()) document.addEventListener('fullscreenchange', () => setTimeout(() => { if (!playing()) canvas.requestPointerLock()?.catch?.(() => {}); }, 100), { once: true });
      toggle();
    }
    // with Esc locked the browser no longer frees the mouse by itself: do it, so the menu can be used
    if (e.code === 'Escape' && playing()) document.exitPointerLock();
  });

  // (above the menus, so it can be clicked with any of them open)
  const button = document.createElement('button');
  button.id = 'fullscreen';
  button.type = 'button';
  button.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:50;padding:6px 10px;border:1px solid #8a7f6a;border-radius:6px;background:#14120fcc;color:#e8dfcc;font:13px Georgia,serif;cursor:pointer';
  const label = () => { button.textContent = document.fullscreenElement ? '⛶ Salir de pantalla completa (O)' : '⛶ Pantalla completa (O)'; };
  label();
  document.addEventListener('fullscreenchange', label);
  button.addEventListener('click', () => { toggle(); button.blur(); });
  if (!new URLSearchParams(location.search).has('capture')) document.body.appendChild(button);
}
