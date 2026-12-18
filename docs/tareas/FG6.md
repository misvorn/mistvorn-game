---
id: FG6
dueño: Gabi
tipo: vfx
prioridad: alta
estado: hecho
relacionadas: [FG4, FG5, GF7]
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
- 2026-12-17 — Gabi — Hecha y aprobada por Gabi.
  1) Luz del cielo (`src/world/sky-light.js`): con los colores del cielo de `weather.js` (arriba, horizonte, suelo) se arma un cielo chico y
     `PMREMGenerator` lo vuelve `scene.environment` (personajes y metales, Standard). El mundo es Lambert (`paint.js`) y no lee ese mapa: le llega
     con una `HemisphereLight` de los mismos colores. Intensidad 0,45 de día; de noche 0,2 y azulada (Gabi). Se rehace solo al cambiar clima u hora.
     `?ibl=0` la apaga.
  2) Rincones (`post.js`, `AO`): oclusión sacada de la profundidad, a media resolución y borroneada, que se apaga lejos (35 a 60 m). Gabi probó
     suave y marcada en la sala nueva `?sala=prueba-luz` y eligió **marcada** (radio 1,3 m, fuerza 1,5). `?ao=suave|marcada|0`. Solo en media y
     alta (`quality.set.ao`); en baja no (Gabi).
  3) La sombra de contacto (`contact-shadow.js`, de Fabri) parada se veía como un círculo encima de los rincones: en el piso el disco del cuerpo
     queda al 60 % y a la mitad de oscuro; en el aire, como antes. Para que lo revise Fabri: GF7.
  No se corrió `npm run check` (Gabi pidió no correrlos salvo que ella lo pida); los rincones suman tres pasadas a media resolución en media y alta.
