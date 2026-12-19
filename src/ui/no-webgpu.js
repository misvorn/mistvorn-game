// L93: sin WebGPU el juego no arranca (decidido el 2026-12-07): sin la física el callejón queda abierto y las cosas que se rompen
// no existen, o sea otro juego. En su lugar, esta pantalla dice qué hacer. `?sinwebgpu` la muestra aunque el navegador la tenga.
//   showNoWebGPU(reason)   (el motivo es physics.js `missing`)
// LG14 (Gabi): con el aspecto del juego: ceniza cayendo y bruma en movimiento (ash-mist.js) y el marco de las fichas (level-card.js).
import { createAshMist } from './ash-mist.js';

const CSS = `
.nw{position:fixed;inset:0;z-index:100;display:flex;overflow:auto;background:#14171f;color:#e9dfcf;font:15px/1.55 system-ui,sans-serif;
  padding:24px;box-sizing:border-box;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.8)}
.nw>canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.nw-box{position:relative;margin:auto;max-width:560px;box-sizing:border-box;padding:34px 40px 26px;
  background:linear-gradient(160deg,rgba(30,24,20,.9),rgba(14,11,10,.86));border:1px solid rgba(184,159,115,.55);box-shadow:inset 0 0 60px rgba(0,0,0,.4);
  clip-path:polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px)}
.nw-box::before{content:'';position:absolute;inset:0 0 auto;height:3px;background:linear-gradient(90deg,transparent,#b89f73,transparent)}
.nw h1{margin:0 0 16px;padding-bottom:14px;font:600 27px/1.2 Georgia,serif;letter-spacing:.02em;color:#f6ecd9;
  background:linear-gradient(90deg,transparent,rgba(184,159,115,.6),transparent) bottom/70% 1px no-repeat}
.nw p{margin:10px 0}
.nw small{display:block;margin-top:16px;color:#b8a88c;font-size:12px}
.nw button{margin-top:16px;padding:9px 24px;font:600 15px Georgia,serif;letter-spacing:.04em;color:#f6ecd9;cursor:pointer;border-radius:2px;
  border:1px solid #b89f73;background:linear-gradient(#3d3129,#261e19);text-shadow:inherit}
.nw button:hover{background:linear-gradient(#54432f,#352920)}
.nw button:focus-visible{outline:2px solid #e0b070;outline-offset:3px}
@media (max-width:480px),(max-height:420px){.nw{padding:12px;font-size:14px}.nw-box{padding:22px 20px 18px}.nw h1{font-size:21px;margin-bottom:10px;padding-bottom:10px}}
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
  const mist = createAshMist();
  el.prepend(mist.canvas);
  document.body.appendChild(el);
  mist.start();
  return el;
}
