---
id: FG1
dueño: Gabi
tipo: vfx
prioridad: baja
estado: no hecho
relacionadas: [GF1, G12, F13]
---
## Qué hay que hacer
Dos detalles de dónde nacen los efectos de acero (`src/allomancy/vfx.js`), encontrados al revisar GF1. Todos usan
`chestAt()` (la posición del controlador más 1,2 m), que casi siempre cae sobre el pecho de Vin, salvo:

- **Colgada de un borde**: el pecho de Vin está unos 55 cm más arriba (a 1,75 m), así que ondas y bruma salen a la
  altura de la cadera. Se puede leer el pecho real con `player.skin.bone('Spine2')`.
- **Lanza**: el anillo de la boca del tiro sale del pecho y la mano que lanza está unos 50 cm más arriba
  (`player.skin.bone('RightHand')` en el golpe). La moneda sale por la línea de la mira (regla de Lucho): eso no cambia.

## Cuándo está hecha
Los efectos salen del cuerpo de Vin también colgada, y Gabi y Fabri aprueban el anillo de la Lanza (o queda anotado
que se deja como está).

## Notas
- 2026-12-08 — Fabri — Creada al revisar GF1.
