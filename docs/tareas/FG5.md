---
id: FG5
dueño: Gabi
tipo: vfx
prioridad: alta
estado: hecho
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
- 2026-12-17 — Gabi — Hecha y aprobada por Gabi. Suavizado por hardware (MSAA) en vez de SMAA/FXAA, que borronean texturas y líneas finas:
  `quality.js` suma la perilla `aa` (alta 4, media 2, baja 2) para la imagen de la pasada de `post.js`; la baja dibuja directo y la suaviza la
  pantalla (`antialias: true` en `main.js`). Capturas de la plaza ampliadas: sin escalones en alta y media. `npm run check -- perf` en verde
  (máximo 151 llamadas y 53 programas). Los cuadros por segundo no se midieron: si en alguna máquina pesa, bajar `aa` o pasar esa calidad a FXAA.
- 2026-12-17 — Gabi — Al probar, la baja se veía demasiado fea: `scale` 0,75 → 0,9 y sombras 1024 → 1536 (sigue sin brillo y con sombras cada 3 cuadros, por debajo de la media). `perf` en verde.
