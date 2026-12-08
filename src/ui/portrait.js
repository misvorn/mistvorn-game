// G8: el retrato de la barra (L16): Vin pintada (imágenes que generó Gabi, 2026-12-07), con o sin la capa de bruma
// según la tenga puesta (skin.cloak, G10). Antes era el modelo en vivo; Gabi prefirió la imagen.
//   const portrait = createPortrait({ player });   la barra dibuja portrait.canvas cuando portrait.ready
import withCloak from './portrait-vin-capa.webp?url';
import plain from './portrait-vin.webp?url';

export function createPortrait({ player }) {
  const load = (src) => Object.assign(new Image(), { src });
  const images = { cloak: load(withCloak), plain: load(plain) };
  const pick = () => images[player.skin?.cloak ? 'cloak' : 'plain'];
  return {
    get canvas() { return pick(); },
    get ready() { const im = pick(); return im.complete && im.naturalWidth > 0; },
  };
}
