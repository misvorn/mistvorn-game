---
id: LF3
dueño: Fabri
tipo: otra
prioridad: baja
estado: hecho
relacionadas: [L51]
---
## Qué hay que hacer
Sonido (y gesto de gritar, si querés) de la voz de alarma de los enemigos. La lógica (L51) emite el evento
`NPC_EVENTS.on('alarm', ({ npc, kind, radius }) => …)` (`src/character/npc.js`) cuando un soldado te ve por primera vez
(`kind: 'soldado'`, avisa a los soldados a 24 m) o cuando un Ojo de estaño o un Buscador te detectan (`kind: 'ojo'` o
`'buscador'`, avisan a 45 m y repiten cada 8 s mientras te siguen). Falta el grito o silbato de cada uno (el soldado, uno
corto de guardia; el Ojo y el Buscador, uno más agudo) y, si querés, que el cuerpo levante un brazo o se lleve la mano a la
boca mientras suena.

## Cuándo está hecha
Con `?alomanticos=ojo` o `?soldados=2` al acercarte se oye el grito de alarma de cada tipo y los demás se dan vuelta hacia
vos. Fabri lo aprueba jugando.

## Notas
- 2026-12-09 — Lucho — Creada a pedido de Lucho: el evento ya sale; mientras no haya sonido, no se oye nada.
- 2026-12-10 — Fabri — Hecha, falta que Fabri la pruebe. El soldado grita y el Ojo y el Buscador silban (grabaciones CC0, en
  `public/audio/LICENCIAS.md`; se elige cuál en `?sonidos`). El que da la alarma se lleva la mano a la boca (`shout`,
  `npc.react`), salvo que esté atacando o recibiendo un golpe.
- 2026-12-10 — Fabri — Más agresiva y realista, a su pedido: gritos de guerra de varios hombres en vez del "hey", y un cuerno de batalla detrás
  con la primera alarma (a lo sumo uno cada 10 s). El Ojo y el Buscador silban y después gritan. En `?sonidos` se elige entre
  cinco gritos, tres cuernos (o ninguno) y tres silbidos.
- 2026-12-10 — Fabri — A su pedido: el grito de guerra es solo del soldado, y el cuerno, más bajo, solo del Ojo y el Buscador (sin silbido
  ni grito; se borraron las grabaciones de silbido). Sobre el que toca el cuerno aparece 3,5 s un ojo rojo con un ! de pupila
  (`vfx.alert`, se ve a través de las paredes). Falta que Fabri la pruebe.
- 2026-12-10 — Fabri — Probada y aprobada.
- 2026-12-11 — Fabri — En `develop`.
