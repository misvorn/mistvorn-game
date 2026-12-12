---
id: GE5
dueño: Equipo
tipo: integración
habilidad: zinc_provoke
prioridad: media
estado: hecho
relacionadas: [L83, L84, LF7, LG7, GF3, GL5, G25, GL7]
---
## Qué hay que hacer
Validar entre los tres lo que ya está en develop (lógica de Lucho, gestos de Fabri, efectos de Gabi): Cinc y latón: Provocar, Arenga (corona de bruma), Discordia (mantener para apuntar con su fantasma, soltar para lanzar; clon de sombra), Contagio (lazo rojo), Estallido; Calma, Campo, Alivio, Desánimo y Rendición; carteles de estado en el marco del blanco.
Que el gesto, el efecto y lo que pasa coincidan en tiempo, que se lea bien de lejos y de cerca y que no moleste para
jugar.

## Cuándo está hecha
Las tres notas de abajo en "aprobado" y los tickets que salgan, cerrados; ahí pasa a `testeado`.

## Cómo probarla
`?sala=metal-cinc&poder=max` y `?sala=prueba-laton`. La Discordia ahora se mantiene y se suelta (G25). Pendiente aparte: GF3 (gestos de Provocar y Arenga distintos) y GL7 (la Zona de calma y otras con telegraph, como la Lluvia).

## Cómo se valida (obligatorio para cada uno)
- Cada uno (Lucho, Fabri y Gabi) lo prueba y deja **su nota abajo**, con fecha, aunque esté todo bien:
  `- AAAA-MM-DD — <quién> — <aprobado | cambios pedidos>: <qué viste>`.
- Si algo está mal (se ve mal, no coincide con el gesto o con lo que hace la lógica, molesta para jugar), en la nota va
  **qué cambiar** y se le crea un ticket a quien corresponde: a Gabi (efectos) `LG<n>` o `FG<n>`, a Lucho (lógica)
  `GL`/`FL`, a Fabri (gesto) `LF`/`GF`; el id del ticket va en la nota y en `relacionadas`.
- Con las tres notas en "aprobado" (y los tickets que hayan salido, cerrados), pasa a `testeado` en la sesión de los
  tres. Sin las tres notas no se marca `testeado`.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi al subir sus efectos a develop: las partes están mergeadas (estado `hecho`). Falta
  la nota de cada uno; la mía va cuando lo juguemos juntos.
- 2026-12-12 — Gabi — Gabi: aprobado Provocar, Arenga y Discordia (con los cambios de G25). Latón: aprobado, con la Zona de calma pendiente de GL7. Falta la nota de Lucho y la de Fabri.
