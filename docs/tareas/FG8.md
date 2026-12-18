---
id: FG8
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [G4, F11]
---
## Qué hay que hacer
**Que la velocidad se vea.** Volando con acero o hierro a más de ~14 m/s: líneas de velocidad en los bordes de la pantalla y partículas de ceniza que pasan rápido cerca de la cámara; al aterrizar fuerte, un anillo de polvo y ceniza (ya hay `dust.js`).

## Por qué
La cámara ya abre el FOV, se inclina y tiembla con la velocidad (`src/character/feel-tuning.js`, `?feel=-fov,-viento` para comparar). Falta lo que se ve: Spider-Man y Titanfall usan líneas y partículas para que 20 m/s se sientan 20 m/s.

## Cuándo está hecha
Volar rápido se nota sin mirar el número; se apaga solo en baja; `perf` en verde.

## Librería sugerida
[three.quarks](https://github.com/Alchemist0823/three.quarks) (ya está en el proyecto, `smoke.js`; anda en WebGL y en WebGPU con `three.quarks/webgpu`).

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel. Leer `player.ctl.velocity` y `ctl.shoved`.
- 2026-12-14 — Fabri — F43 ya está en develop: el salto nuevo es el de siempre ahora; `?salto=viejo` para comparar.
- 2026-12-17 — Gabi — Hecha y aprobada por Gabi.
  1) Líneas de velocidad (`src/allomancy/speed-mist.js`, `SPEED_MIST`): en el aire desde 13 m/s (a pleno a 26), hilachas de bruma muy
     difuminadas que nacen adelante, a los costados del camino (nunca al centro), y pasan de largo; quietas en el mundo y estiradas con la
     velocidad. En baja no hay. `?velocidad=0` las apaga.
  2) Aterrizaje fuerte (`vfx.js`, `landing`, `HARD_LANDING`): desde 10 m/s de caída (todo crece hasta 22), anillo de polvo por el piso de 2 a
     6 m, ceniza que se levanta y temblor de cámara, que se suma al golpe de `FEEL.LAND` de Fabri.
  Probado en el laboratorio (`?lanzado=26&alto=12` y `?alto=30`). No se corrió `npm run check` (Gabi pidió no correrlos salvo que ella lo pida).
