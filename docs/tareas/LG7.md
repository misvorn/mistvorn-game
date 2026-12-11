---
id: LG7
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L83, L84, LG3, LF7, G16, G17]
---
## Qué hay que hacer
VFX de cinc y latón (reemplaza G16 y G17): barra de casteo sobre el NPC (3 s de Discordia y barra de calma de Aplacar, visual), carga de cinc visible sobre el NPC (hasta 3, para Estallido), `zinc_provoke`, `zinc_contagion`, `zinc_rally`, `zinc_burst` (onda), `brass_calm` (sueño), `brass_field` (zona), `brass_dishearten`, `brass_relief` (limpieza) y `brass_yield`. Incluye las marcas o íconos de los estados de L29 cuando son de cinc o latón.

## Cuándo está hecha
Cada habilidad tiene efecto, y las barras y cargas sobre el NPC se leen a distancia. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF7) ya está en `develop`, con efectos provisionales de cinc y latón (FG3).
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de este metal que dejó F34/FG3 en `vfx.js`; FG3 ya no los cubre.
