// Keeps the game's keys away from the browser while playing (F8).
//   guardBrowserKeys(canvas)
// Clicking to play also goes fullscreen: only there Chrome and Edge let a page keep Ctrl+W, Ctrl+T and Ctrl+N (Keyboard
// Lock API). Esc stays out of the lock, so one press still leaves. Other browsers get a "leave the page?" prompt.
const LOCKED = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`),
  ...'0123456789'.split('').map((n) => `Digit${n}`),
  ...Array.from({ length: 10 }, (_, i) => `F${i + 1}`),
  'Tab', 'Space', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
];

export function guardBrowserKeys(canvas) {
  const playing = () => document.pointerLockElement === canvas;
  let ctrl = false;
  addEventListener('keydown', (e) => {
    ctrl = e.ctrlKey;
    if (playing() && e.code !== 'F11' && e.code !== 'F12') e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { ctrl = e.ctrlKey; }, true);
  addEventListener('beforeunload', (e) => { if (playing() && ctrl) e.preventDefault(); });
  canvas.addEventListener('click', async () => {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.().catch(() => {});
    navigator.keyboard?.lock?.(LOCKED).catch(() => {});
  });
}
