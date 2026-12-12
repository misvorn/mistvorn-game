---
id: GE9
dueño: Equipo
tipo: integración
prioridad: media
estado: hecho
relacionadas: [FG2, FL4, FL5, F28, F30, GL8, GL9, GF4]
---
## Qué hay que hacer
Validar entre los tres lo que ya está en develop (lógica de Lucho, gestos de Fabri, efectos de Gabi): el combate cuerpo a
cuerpo contra el soldado y el koloss. Zona en el piso que se llena antes del golpe, destello de la mira y de la lanza al
momento de apretar, estela de la lanza, cubrirse, parry, guardia rota, el golpe que entra según el ataque, el golpe al piso
del koloss y la esquiva perfecta.
Que el gesto, el efecto y lo que pasa coincidan en tiempo, que se lea bien de lejos y de cerca y que no moleste para jugar.

Ya se sabe y tiene tarea: la embestida falla sola (GL8), de costado casi no cuenta la esquiva perfecta (GL9) y la estocada
fallada se ve rara (GF4).

## Cuándo está hecha
Las tres notas de abajo en "aprobado" y los tickets que salgan, cerrados; ahí pasa a `testeado`.

## Cómo probarla
`?sala=prueba-golpes`: una estación por ataque y una con todos (7 pasa a la siguiente, 6 vuelve); con `&poder=max`, difíciles.
Después, `?soldados=3&hostiles`. Guardia: Lateral 1 del mouse (Opciones); apretada al destellar la mira, parry. Esquiva:
doble toque de una dirección.

## Cómo se valida (obligatorio para cada uno)
- Cada uno (Lucho, Fabri y Gabi) lo prueba y deja **su nota abajo**, con fecha, aunque esté todo bien:
  `- AAAA-MM-DD — <quién> — <aprobado | cambios pedidos>: <qué viste>`.
- Si algo está mal (se ve mal, no coincide con el gesto o con lo que hace la lógica, molesta para jugar), en la nota va
  **qué cambiar** y se le crea un ticket a quien corresponde: a Gabi (efectos) `LG<n>` o `FG<n>`, a Lucho (lógica)
  `GL`/`FL`, a Fabri (gesto) `LF`/`GF`; el id del ticket va en la nota y en `relacionadas`.
- Con las tres notas en "aprobado" (y los tickets que hayan salido, cerrados), pasa a `testeado` en la sesión de los
  tres. Sin las tres notas no se marca `testeado`.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi al subir FG2 a develop: las partes están mergeadas (estado `hecho`). Falta la nota de
  cada uno; la mía va cuando lo juguemos juntos.
