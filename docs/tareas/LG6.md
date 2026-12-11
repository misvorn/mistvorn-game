---
id: LG6
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L80, LG3, LF8]
---
## Qué hay que hacer
VFX de estaño: `tin_trail` Rastro (halo de humo o bruma de color estaño, más chico que el enemigo, de **10 pasos del pasado y 10 del futuro** de la patrulla de los 3 NPC más cercanos; se difumina del pasado hacia el futuro; parecido a ver a través de la pared con estaño encendido pero más chico), `tin_read` (marca del ataque antes de salir y destello del haste al esquivar justo). Los sentidos de las que quedan (G15) no cambian.

## Cuándo está hecha
El halo se lee de pasado a futuro y se difumina, sin ocultar al NPC. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-10 — Fabri — Fabri pidió otra Marca del cazador y otros Sentidos extremos, así que estos dos sí cambiaron (`vfx.js`: `mark`, `markSign`, `extreme`, `auraMist`). Son provisionales: miralos y ajustalos a tu criterio (LF8).
- 2026-12-10 — Fabri — También es provisional el ojo de alerta del vigía que toca el cuerno (`vfx.js`: `alertSign`, sale de `markSign`; LF3).
- 2026-12-10 — Fabri — Los Sentidos extremos provisionales no le gustan a Fabri: conviene rehacer el efecto, no partir de este. La Marca del cazador sí le gustó.
- 2026-12-11 — Fabri — Mi parte (LF8) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de estaño (Marca, Sentidos extremos, ojo de alerta, Lectura de combate y Rastro). Recordatorio: los Sentidos extremos hay que rehacerlos; la Marca del cazador gustó.
