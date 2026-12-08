---
id: GL1
dueño: Lucho
tipo: otra
prioridad: media
estado: hecho
relacionadas: [G12, L31, F6]
---
## Qué hay que hacer
Revisar y validar, jugando, los efectos de acero (G12) contra tu lógica (L31):
- Ráfaga, Escudo, Campo magnético, Lanza y el reventón del escudo. Leen `steelSkills.events` (`burst`, `shieldUp`,
  `shieldDown`, `shieldOver`, `field`, `deflect`, `spear`, `nova`) y `coins.events` (`launch`, `hitBody`). ¿Se leen
  bien en combate? ¿Hay algún caso de la lógica que no tenga efecto o que lo tenga de más?
- En `steel-skills.js` (tu archivo) cambié solo el dibujo: saqué la burbuja de prueba del campo, y las monedas del
  escudo son un 30 % más chicas, con el borde y una bruma azul tenue (`haze`). La lógica no cambió.
- La mira (`target-hud.js`): el texto sobre lo que apuntás viene apagado (se prende en Escape, "Texto de la mira") y
  el anillo es un 30 % más tenue.

Prueba: `?skin=vin&soldados=2`; las habilidades se aprenden con K. Checks: `npm run check -- acero coins steel agile`.

## Cuándo está hecha
Lucho anota abajo si lo valida o qué hay que cambiar. Si es algo mío, se lo paso a Gabi como tarea.

## Notas
- 2026-12-08 — Gabi — Creada al cerrar G12: que Lucho revise que los efectos de acero acompañan bien su lógica y deje
  su comentario acá.
- 2026-12-08 — Lucho — Validado jugando (3 soldados, y Lanzamonedas y Nacido de L30): los efectos de acero acompañan bien la lógica de L31. Sin cambios. Hecha y aprobada por Lucho.
