---
id: FG7
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [FG4, L92]
---
## Qué hay que hacer
**Atmósfera y bruma.** Niebla de altura (más densa abajo, en las calles) en lugar de la niebla pareja, rayos de sol entre la ceniza de día y, de noche, la bruma canon (blanca y gris) que se arremolina con el viento y se abre alrededor de Vin al pasar. Va con el sistema de hora y bruma de Lucho.

## Por qué
La bruma es la firma de Nacidos de la Bruma y hoy casi no se ve. La profundidad atmosférica es lo que hace que una ciudad se vea grande.

## Cuándo está hecha
De noche, en la plaza, la bruma se lee como bruma (no como niebla gris pareja) y no tapa la jugabilidad; `perf` en verde.

## Librería sugerida
`GodRaysEffect` de [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing); niebla de altura propia en `ShaderChunk.fog_fragment`; si se pasa a WebGPU (FL12), la niebla volumétrica de TSL. Cielo físico: [takram three-atmosphere](https://github.com/takram-design-engineering/three-geospatial) (estable en WebGL; WebGPU en desarrollo).

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel.
- 2026-12-17 — Gabi — Hecha y aprobada por Gabi.
  1) Niebla de altura (`paint.js`, `FOG_HEIGHT`): en los materiales del mundo la niebla pesa A·e^(-y/H)+B (1, 0,4, 10 m), promediada de la cámara
     al píxel: espesa en las calles, limpia arriba. De día y de noche. Los personajes (Standard) siguen con la niebla pareja de three.
  2) Rayos de sol (`src/world/sun-rays.js`): de día y sin lluvia, cada 55 a 95 s (3 a 5 cada 5 minutos, Gabi) bajan 3 haces cálidos alrededor de
     la cámara, durante 14 a 22 s. Más parados que el sol del atardecer (si no, salían acostados). Gabi los bajó de 9 a 3 y un 30 % de intensidad.
     `?rayos=1` los deja prendidos.
  3) La bruma de noche (`night-mist.js`) se abre siempre alrededor de Vin, a 2-4 m con el borde roto (`weather.player`, `main.js`). Color, el de hoy.
  No se corrió `npm run check` (Gabi pidió no correrlos salvo que ella lo pida).
- 2026-12-17 — Gabi — Al probar: los rayos se cortaban de golpe en el aire. Ahora apuntan al sol, miden 420 m, se afinan y se desvanecen hacia él (`TAIL`); intensidad a la mitad (0,14). Aprobado por Gabi.
