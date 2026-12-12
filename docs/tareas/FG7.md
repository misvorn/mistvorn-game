---
id: FG7
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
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
