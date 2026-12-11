---
id: LG4
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L76, L77, L78, LG3, LF5, LG1]
---
## Qué hay que hacer
VFX de acero y hierro nuevos: `steel_shotgun` (abanico de monedas con estela), `iron_claw` (hilo de bruma que arrastra al NPC), `iron_swing` (hilo tenso con el ancla y la soltada), `iron_snatch` (el arma flota y vuelve), `iron_well` (pozo que gira y junta metal). Reutilizá los de las retiradas y de G12/G13 donde sirvan. Revisá de paso LG1 (hilos de acero y hierro).

## Cuándo está hecha
Cada una con su efecto (o anotado que reutiliza), legible en combate. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-10 — Fabri — Hay un efecto provisional del Escopetazo en `vfx.js` (`blast`, `blasted`): cono de bruma, golpe de aire y polvo. Cambialo o dejalo, como prefieras (LF5).
- 2026-12-10 — Fabri — El Escopetazo provisional no le gusta a Fabri: conviene rehacer el efecto, no partir de este.
- 2026-12-11 — Fabri — Mi parte (LF5) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión: acá entran también los provisionales de hierro (Garra, Arrebatar, Pozo) y el Ancla de vuelo (`vfx.js`, F34/FG3). Nombres vigentes: Metralla de acero `steel_shotgun`, Ancla de vuelo `iron_swing`. La Lluvia de monedas y el Imán son de LG11.
