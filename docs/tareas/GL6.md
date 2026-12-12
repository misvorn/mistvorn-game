---
id: GL6
dueño: Lucho
tipo: lógica
habilidad: steel_magnetic_field
prioridad: media
estado: no hecho
relacionadas: [L31, L90, G24]
---
## Qué hay que hacer
La combinación del Campo magnético con el Imán de monedas, que estaba en Godot y no se pasó a la web. Del registro
(`docs/habilidades/steel_magnetic_field.md`): "el Imán de monedas con el campo puesto trae todas las monedas cercanas,
rebotan hacia afuera y el campo se rompe en una onda de choque".

Hoy, con el Campo puesto, el Imán trae las monedas como siempre y no pasa nada más (`iron-skills.js`, `updateMagnet`,
no mira `steel.fieldOn`). Gabi esperaba la repulsión instantánea al usarlo.

Falta definir (Lucho, con Gabi para lo que se ve):
- Cuándo se dispara: al apretar el Imán con el Campo puesto, o cuando las monedas llegan al borde del campo.
- Qué hace la onda: empuje a los enemigos dentro de un radio, daño de las monedas que salen, aturdido o no.
- Que el campo se termine (se rompe) y si eso afecta la recarga de los dos.
- Un evento para el efecto (por ejemplo `{ type: 'fieldBurst', at, coins }` en `steel.events`), así Gabi dibuja el
  rebote de las monedas y la onda de choque.

## Cuándo está hecha
Con el Campo puesto, usar el Imán hace que las monedas cercanas salgan despedidas hacia afuera y el campo se rompa en
una onda que empuja a los enemigos; el Campo queda apagado. Sale el evento para el efecto.

## Cómo probarla
`?sala=prueba-2`: Campo (2), después Imán de monedas (4) con monedas tiradas cerca y soldados alrededor.

## Notas
- 2026-12-12 — Gabi — Creada al probar G24: con el Campo puesto, el Imán no hace la repulsión que debería. El efecto
  (rebote de las monedas y onda de choque) lo hago yo cuando esté el evento.
