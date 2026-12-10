---
id: GL2
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [L79, LG5]
---
## Qué hay que hacer
Que la Embestida (`pewter_charge`) rompa lo destructible que se lleva puesto (paredes, cajas, piezas): hoy solo pega a
los NPC. El efecto del choque ya está (LG5: destello, cascotes, polvo y freno del golpe, `vfx.js` mira adelante con
`ctl.cast`); si la lógica pasa a emitir un `impact` con el punto, el efecto se engancha ahí y deja de mirar por su cuenta.
Se puede resolver dentro de L79 ("contra pared pega más").

## Cuándo está hecha
Embistiendo una pared destructible, se rompe donde pega y la historia no queda trabada. Lucho lo prueba.

## Notas
- 2026-12-09 — Gabi — Creada al hacer LG5: quiere que al embestir salten trozos del material y reaccione.
