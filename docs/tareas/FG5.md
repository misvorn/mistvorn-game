---
id: FG5
dueño: Gabi
tipo: vfx
prioridad: alta
estado: no hecho
relacionadas: [FG4, FL12, F42]
---
## Qué hay que hacer
**Bordes limpios (antialias).** `main.js` crea el renderer con `antialias: false` y `post.js` dibuja a una textura sin MSAA: los bordes de techos, rejas y la silueta de Vin tiemblan. En alta: `samples: 4` en el `sceneTarget` de `post.js`; en media y baja: SMAA o FXAA al final.

## Por qué
El serrucho es lo primero que hace ver "prototipo" a un juego 3D.

## Cuándo está hecha
Bordes sin escalones en la plaza y en movimiento; `npm run check -- perf` sigue debajo de 200 llamadas y 64 programas.

## Librería sugerida
`SMAAEffect` de [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) (v6, WebGLRenderer, junta varios efectos en una pasada) o `SMAAPass` de `three/addons`. Si se migra a WebGPURenderer (FL12), `smaa()`/`fxaa()` de TSL.

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel.
