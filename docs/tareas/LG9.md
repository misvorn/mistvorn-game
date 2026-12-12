---
id: LG9
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L82, L75, LG3, LF8, G19]
---
## Qué hay que hacer
VFX y UI de bronce (reemplaza G19): `bronze_pulse` (el pulso y las marcas de reconocido sobre cada NPC: tipo, metales y nivel, que se lean), `bronze_probe` (el reconocido de uno solo con la resistencia reducida), `bronze_warning` (flecha en el borde de la pantalla desde dónde viene el ataque, con el RGB del metal y una flecha de otro color para los sin metal; solo ataques a más de 20 m), `bronze_reserves` (barra de metal del alomántico) y `bronze_heartbeat` (lo que ven los aliados, 60 s). Distinguir de lo que muestra el estaño: bronce da información de lo que son, no de dónde están.

## Cuándo está hecha
Los marcadores son legibles, las flechas tienen el color del metal y el reconocido se ve diferente a lo del estaño. Gabi lo prueba.

## Tickets
Uno por poder; Gabi los prueba todos juntos y dice qué cambiar. Push recién con todos en `[x]`.
- [x] `bronze_pulse` (Pulso). Aprobado por Gabi el 2026-12-12.
- [x] `bronze_probe` (Sondeo). Aprobado por Gabi el 2026-12-12.
- [x] `bronze_heartbeat` (Latido compartido). Aprobado por Gabi el 2026-12-12.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF8) ya está en `develop`, con efectos provisionales de bronce (FG3).
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de este metal que dejó F34/FG3 en `vfx.js`; FG3 ya no los cubre.
- 2026-12-11 — Gabi — Solo el Pulso más suave (onda y barridos a la mitad). Falta lo de UI de esta tarea (marcas de reconocido, flechas de aviso, barra de reservas). Sala `?sala=prueba-bronce`.
- 2026-12-12 — Gabi — Aprobado y mergeado a develop (junto con LG4 a LG11). Sin chequeos de la regla 15: Gabi pidió mergear solo con el build y las pruebas cortas del laboratorio. Las salas de prueba (`?sala=prueba-1`, `prueba-2`, `prueba-estano`, `prueba-cinc`, `prueba-laton`, `prueba-cobre`, `prueba-bronce`) quedan en develop por ahora, por decisión de Gabi (excepción a la regla 21). Para Lucho: GL4 (la Lluvia) y GL5 (lo que se tocó de su lógica). Para Fabri: GF3.
