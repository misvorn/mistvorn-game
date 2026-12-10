---
id: FL7
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [F34, FL5, FL6]
---
## Qué hay que hacer
Mirar lo que F34 cambió en tu lógica (está en la rama `F34-calidad`, sin mergear) y decir si queda, se ajusta o vuelve atrás.

- **`melee.js`, golpes que avanzan:** a 1,8 m cuatro de cinco golpes salían al aire (el alcance es 1,6 m). Ahora, si hay alguien de pie a
  menos de 3,2 m y a menos de 45° de la mira (o el fijado), Vin avanza hacia él mientras el golpe viaja y frena a 1,15 m. Constantes:
  `LUNGE`, `LUNGE_STOP`, `LUNGE_SPEED`. El alcance, el daño y a quién le pega no cambian. Solo en el piso.
- **`melee.js`:** el evento `hurt` lleva `broke` (se rompió la guardia), para que suene.
- **`copper-skills.js`, `iron-skills.js`, `tin-skills.js`:** se fueron las esferas de prueba; lo dibuja `vfx.js`. Las reglas no cambian. Se
  exponen `cloudList`, `trail`, `well` y, en peltre, `frenzyOn`.
- **`cast-sounds.js`:** un poder que alcanza a varios a la vez suena una sola vez.

## Cuándo está hecha
Lucho probó el combo contra soldados y contra el koloss, y aprobó o corrigió los valores del avance.

## Notas
- 2026-12-10 — Fabri — Creada. Los chequeos de cuerpo a cuerpo, defensa, hierro, peltre, estaño, latón, cobre, bronce y sonidos pasan.
- 2026-12-10 — Fabri — Además: el señuelo de cobre aparece adelante y a un lado (antes lo tapaba el propio jugador), y hierro expone
  `weaponList` y `drags(npc)`. Para mirar: la Garra frena a 2 m, pero el enemigo termina a 1,2 m y tapa a Vin.
