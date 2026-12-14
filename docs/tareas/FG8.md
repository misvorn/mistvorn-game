---
id: FG8
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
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
