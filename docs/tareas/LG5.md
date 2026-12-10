---
id: LG5
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L79, LG3, LF6]
---
## Qué hay que hacer
VFX de peltre: `pewter_dash` (estela del paso), `pewter_riposte` (destello del contragolpe y la guardia rota), `pewter_postpone` (aura de lo postergado que se carga y se paga al final, que se lea la "deuda"), `pewter_charge` y `pewter_frenzy` (indicador de golpes seguidos).

## Cuándo está hecha
Cada una con su efecto, legible y sin tapar la pantalla. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
