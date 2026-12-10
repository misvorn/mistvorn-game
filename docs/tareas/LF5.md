---
id: LF5
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [L76, L77, L78, LF4, LG4]
---
## Qué hay que hacer
Gestos de acero y hierro nuevos: `steel_shotgun` (Escopetazo: abanico de monedas con las dos manos, empujón corto), `iron_claw` (Garra: tirón con la mano abierta y recibir al NPC), `iron_swing` (Columpio: colgado de un ancla, balanceo y soltada), `iron_snatch` (Arrebatar: arrancar el arma y el empuje de devolución) e `iron_well` (Pozo gravitatorio: mano al piso o al punto marcado). Reutilizá los de las retiradas donde sirvan (`steel_spear`, `iron_hook`, `iron_drag`, `iron_disarm`, `iron_mass_yank`).

## Cuándo está hecha
Cada una con su gesto (o anotado que reutiliza uno), pegando donde la lógica emite `cast:hit`. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
