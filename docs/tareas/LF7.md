---
id: LF7
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [L83, L84, LF4, LG7]
---
## Qué hay que hacer
Gestos de cinc y latón: `zinc_provoke`, `zinc_discord` (mantener la mira durante los 3 s de casteo, más la pose del NPC controlado), `zinc_contagion`, `zinc_rally`, `zinc_burst`, `brass_calm` (mano abierta que calma; pose del NPC dormido), `brass_field`, `brass_dishearten`, `brass_relief` y `brass_yield`. Pueden compartir gestos entre habilidades de una misma familia y se anota. El NPC controlado y dormido necesitan pose propia (se suman a F29).

## Cuándo está hecha
Cada habilidad tiene gesto (o anotado que reutiliza uno) y los NPC controlado y dormido tienen pose. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
