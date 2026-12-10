---
id: LF6
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [L79, LF4, LG5]
---
## Qué hay que hacer
Gestos de peltre: `pewter_dash` (esquiva rápida; incluye la transición de movimiento y recuperación), `pewter_riposte` (bloqueo y contragolpe, con la pose del NPC que rompe la guardia), `pewter_postpone` (cuerpo que aguanta, y la "paga" al terminar), `pewter_charge` (embestida con el hombro, derribo) y `pewter_frenzy` (golpes seguidos más rápidos). Reutilizá los de las retiradas donde sirvan.

## Cuándo está hecha
Cada una con su gesto, legible en combate y sin pisar el controlador. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
