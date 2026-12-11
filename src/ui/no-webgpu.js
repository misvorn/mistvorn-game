// L93: sin WebGPU el juego no arranca (decidido el 2026-12-07): sin la física el callejón queda abierto y las cosas que se rompen
// no existen, o sea otro juego. En su lugar, esta pantalla dice qué hacer. `?sinwebgpu` la muestra aunque el navegador la tenga.
//   showNoWebGPU(reason)   (el motivo es physics.js `missing`)
const CSS = `
.nw{position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;background:#14100d;color:#f0e6d8;
  font:15px/1.5 system-ui,sans-serif;padding:24px;text-align:center}
.nw-box{max-width:520px}
.nw h1{margin:0 0 10px;font-size:22px;font-weight:600;color:#e8c890}
.nw p{margin:8px 0}
.nw small{display:block;margin-top:14px;opacity:.6;font-size:12px}
.nw button{margin-top:16px;padding:8px 18px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;border:1px solid #6b5a4a;background:#2e2520}
.nw button:hover{background:#3d3129}
.nw button:focus-visible{outline:2px solid #e0b070;outline-offset:2px}
`;

export function showNoWebGPU(reason) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.className = 'nw'; el.setAttribute('role', 'alert');
  el.innerHTML = `<div class="nw-box"><h1>Mistvorn necesita WebGPU</h1>
    <p>Las cosas que se rompen (el muro del callejón, el carro, las casas) se simulan en la placa de video con WebGPU, y sin eso no se puede jugar.</p>
    <p>Abrí el juego en una PC con la última versión de Chrome o Edge. Si ya lo usás, revisá que esté activada la aceleración por hardware en la configuración del navegador.</p>
    <button type="button">Probar de nuevo</button><small></small></div>`;
  el.querySelector('small').textContent = reason;
  el.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(el);
  return el;
}
