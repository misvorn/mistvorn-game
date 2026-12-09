---
id: LF1
dueño: Fabri
tipo: gesto
habilidad: steel_coin_burst
prioridad: media
estado: hecho
relacionadas: [L46, F13]
---
## Qué hay que hacer
Revisar el gesto de la Ráfaga de monedas (`steel_coin_burst`, F13, `src/character/skill-poses.js`) con su nuevo tiempo.
En L46, a pedido de Lucho, la Ráfaga sale a los 0,3 s de apretar (antes 0,77 s: `STEEL.IMPACT.burst` en
`src/allomancy/steel-skills.js`). El gesto se comprime solo para que su golpe caiga en ese cuadro (`player.skill(id, at,
lands)`), así que la preparación ahora dura menos de la mitad y puede verse apurada. Ajustar la coreografía para que se
lea bien con el golpe a 0,3 s (o rehacerla corta), sin cambiar ese tiempo.

Contrato que se mantiene: la lógica emite `cast:start` al apretar y `cast:hit` a los 0,3 s (cuando salen las monedas);
el gesto tiene que tener su golpe ahí. Ajustable: la duración total del gesto y lo que pasa después del golpe.

## Cuándo está hecha
Con `?probar=acero&soldados=3`, la Ráfaga se ve fluida: el golpe del brazo coincide con la salida de las monedas a los
0,3 s y la preparación no se ve cortada. Fabri la aprueba jugando.

## Notas
- 2026-12-08 — Lucho — Creada por Lucho tras L46 (cambio del tiempo de la Ráfaga). Mi parte ya está (mergeada en develop, 93565e8).
- 2026-12-08 — Fabri — Coreografía rehecha corta (`skill-poses.js`): un solo envión que pasa por la bolsa, latigazo
  en el cuadro en que salen las monedas (0,3 s) y el seguimiento de antes. Aprobada por Fabri el 2026-12-09 y mergeada a develop.
