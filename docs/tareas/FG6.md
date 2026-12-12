---
id: FG6
dueño: Gabi
tipo: vfx
prioridad: alta
estado: no hecho
relacionadas: [FG4, FG5]
---
## Qué hay que hacer
**Luz que envuelve: IBL y oclusión ambiental.** No hay `scene.environment`: los materiales solo ven el sol y una luz ambiente plana. 1) Generar el entorno con `PMREMGenerator` desde el cielo que ya se hornea (`sky.bake`), una vez por cambio de hora, o un HDRI de ceniza de Poly Haven. 2) Sumar oclusión ambiental en pantalla (esquinas, aleros, pies contra el piso).

## Por qué
Es la diferencia entre "cajas iluminadas" y una ciudad con volumen. La AO pega a Vin al piso y a las casas entre sí.

## Cuándo está hecha
Capturas antes y después aprobadas; `perf` en verde; en baja se puede apagar la AO.

## Librería sugerida
[N8AO](https://github.com/N8python/n8ao) (SSAO estable, para WebGLRenderer y pmndrs/postprocessing; hay versión TSL para WebGPU). HDRIs CC0: [Poly Haven](https://polyhaven.com/hdris).

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel.
