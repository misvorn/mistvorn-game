---
id: GE2
dueño: Equipo
tipo: integración
habilidad: steel_shotgun
prioridad: media
estado: hecho
relacionadas: [L76, L77, L78, LF5, LG4, GL6]
---
## Qué hay que hacer
Validar entre los tres lo que ya está en develop (lógica de Lucho, gestos de Fabri, efectos de Gabi): Acero y hierro: Metralla, Garra, Columpio, Arrebatar, Pozo, Empuje y Tirón básicos, Escudo (estelas azules) y Campo magnético (esfera de bruma).
Que el gesto, el efecto y lo que pasa coincidan en tiempo, que se lea bien de lejos y de cerca y que no moleste para
jugar.

## Cuándo está hecha
Las tres notas de abajo en "aprobado" y los tickets que salgan, cerrados; ahí pasa a `testeado`.

## Cómo probarla
`?sala=metal-acero&poder=max` y `?sala=metal-hierro&poder=max`; Escudo y Campo en `?sala=prueba-2` (1 y 2). Pendiente aparte: Campo + Imán (GL6, falta la lógica).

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
- 2026-12-12 — Gabi — La Lluvia es la referencia del telegraph (mantener y soltar) para las demás: GL7.
