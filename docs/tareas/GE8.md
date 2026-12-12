---
id: GE8
dueño: Equipo
tipo: integración
prioridad: media
estado: hecho
relacionadas: [L69, L72, L73, L93, LG10, G24, G25]
---
## Qué hay que hacer
Validar entre los tres lo que ya está en develop (lógica de Lucho, gestos de Fabri, efectos de Gabi): Interfaz: la mira de tres círculos (blanco vacío; centro con el reloj, solo a rango de habilidades con alcance y con la recarga de la última usada primero; aviso de dirección y color del ataque; blanco/azul en vuelo; sin rombos), el marco del blanco con íconos de estado (tooltip al pasar el mouse), el borde que se enciende al recibir un golpe, íconos de todas las habilidades y el panel de stats.
Que el gesto, el efecto y lo que pasa coincidan en tiempo, que se lea bien de lejos y de cerca y que no moleste para
jugar.

## Cuándo está hecha
Las tres notas de abajo en "aprobado" y los tickets que salgan, cerrados; ahí pasa a `testeado`.

## Cómo probarla
`?soldados=3&hostiles` (aviso de golpes), `?sala=prueba-bronce` (monedas de lejos), `?sala=metal-cinc` (centro a rango), Escape → "Mira inteligente".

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
