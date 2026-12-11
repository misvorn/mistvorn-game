---
id: FL7
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [F34, FL5, FL6]
---
## Qué hay que hacer
Mirar lo que F34 cambió en tu lógica (en `develop`) y decir si queda, se ajusta o vuelve atrás.

- **`melee.js`, golpes que avanzan:** a 1,8 m cuatro de cinco golpes salían al aire (el alcance es 1,6 m). Ahora, si hay alguien de pie a
  menos de 3,2 m y a menos de 45° de la mira (o el fijado), Vin avanza hacia él mientras el golpe viaja y frena a 1,15 m. Constantes:
  `LUNGE`, `LUNGE_STOP`, `LUNGE_SPEED`. El alcance, el daño y a quién le pega no cambian. Solo en el piso.
- **`melee.js`:** el evento `hurt` lleva `broke` (se rompió la guardia), para que suene.
- **`copper-skills.js`, `iron-skills.js`, `tin-skills.js`:** se fueron las esferas de prueba; lo dibuja `vfx.js`. Las reglas no cambian. Se
  exponen `cloudList`, `trail`, `well` y, en peltre, `frenzyOn`.
- **`cast-sounds.js`:** un poder que alcanza a varios a la vez suena una sola vez.

- **Apuntado (`aim.js`, 2026-12-10):** cada poder elegía su blanco por su lado. Ahora `aim.take(alcance, ok)` da el mismo que se ve marcado
  (el fijado, o el más cerca de la mira a menos de 7°) o nadie: los conos propios de cada poder se fueron. La moneda y el Escopetazo corrigen hasta 2,5° sin
  fijar y 16° con fijado, adelantándose al que se mueve; no persigue en el aire. Con fijado, un toque alcanza: la moneda sigue impulsada
  hasta 30 m (`coin.sure`). Si te parece mucho, los números están en `AIM`.
- **Pozo y Zona de sosiego** salen sobre el fijado si está a su alcance.
- **`lock-on.js`:** la cámara centra al fijado, cede con el mouse, pasa a otro si lo mirás de lleno y, si cae, sigue con el más cercano.
- **Aplacar** duerme de verdad (`npc.asleep`): se queda quieto, con su pose y su cartel "Dormido".
- **Cinc, latón y estaño:** se fueron las barras, el aviso de cargas, el cilindro y la esfera de prueba; los dibuja `vfx.js`. Se exponen `cast`,
  `zoneList`, `warnList`, `swingItem` y quiénes reciben Arenga y Alivio. Las reglas no cambian.
- **Garra:** el enemigo queda a ~1,4 m, no encima.

## Cuándo está hecha
Lucho probó el combo contra soldados y contra el koloss, y aprobó o corrigió los valores del avance.

## Notas
- 2026-12-10 — Fabri — Creada. Los chequeos de cuerpo a cuerpo, defensa, hierro, peltre, estaño, latón, cobre, bronce y sonidos pasan.
- 2026-12-10 — Fabri — Además: el señuelo de cobre aparece adelante y a un lado (antes lo tapaba el propio jugador), y hierro expone
  `weaponList` y `drags(npc)`. Para mirar: la Garra frena a 2 m, pero el enemigo termina a 1,2 m y tapa a Vin.
- 2026-12-11 — Fabri — F34 ya está en `develop`. Decisión de Fabri: si Lucho tiene o quiere un sistema de apuntado propio, manda el de Lucho. En `develop` no
  había uno común (cada poder tenía su cono), por eso entró `aim.js`; empujar y tirar siguen con tu selección de L41. Si preferís el tuyo, se
  cambia en `aim.js` (`take` y `shot`) y lo toman todos.
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Lucho): el apuntado ya está resuelto, quedan los valores de L88 (`BEND` 1,5°, `BEND_LOCKED` 6°,
  `SOFT` 4°) y la cámara libre con el fijado. Del resto, aprobar los golpes que avanzan (`LUNGE` 3,2 m), que es lo único que cambia cómo se juega:
  falta que Lucho lo pruebe contra el koloss. Lo demás (efectos que salieron de la lógica, dormido de verdad, sonido único) no cambia reglas.
