// El monedero en pantalla (W17): "Monedas 1000" abajo a la izquierda, con un destello cuando sube o baja.
//   const counter = createCoinCounter(coins);  cada cuadro: counter.update()
export function createCoinCounter(coins) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:12px;bottom:12px;font:600 14px system-ui,sans-serif;color:#d8dde6;'
    + 'background:rgba(20,16,14,.6);border:1px solid #5a5f6a;border-radius:4px;padding:4px 10px;pointer-events:none;'
    + 'transition:color .25s,border-color .25s';
  document.body.appendChild(el);
  let shown = null, flashUntil = 0;
  return {
    el,
    update() {
      if (coins.held === shown) { if (flashUntil && performance.now() > flashUntil) { flashUntil = 0; el.style.color = '#d8dde6'; el.style.borderColor = '#5a5f6a'; } return; }
      if (shown != null) { el.style.color = coins.held > shown ? '#ffe9a8' : '#9fc4ff'; el.style.borderColor = el.style.color; flashUntil = performance.now() + 250; }
      shown = coins.held;
      el.textContent = `Monedas ${shown}`;
    },
  };
}
