---
id: LF4
dueño: Fabri
tipo: gesto
prioridad: alta
estado: no hecho
relacionadas: [L71, LG3, F13, F14, F15, F16, F17, F18, F19, F20]
---
## Qué hay que hacer
Limpiar tus gestos de las habilidades que se retiran, para que no quede código ni datos muertos. Las 32 retiradas están en `docs/habilidades/PLAN_V2.md` (sección "Habilidades retiradas"). Revisá `src/character/skill-poses.js`, la tabla de gestos y clips que usan, `tools/skill-video.mjs` y lo que sea tuyo (F13 a F20). Borrá lo de las retiradas; lo que sirva para una nueva (ver la columna "Adapta" de la tabla) renombralo a su id nuevo y anotalo. No toques lo de las 16 que quedan ni el cuerpo del NPC (F27-F29). L71 hace lo mismo con la lógica y la tabla de habilidades.

## Cuándo está hecha
Sin referencias a ids retirados en tus archivos, `npm run check -- move skin` (y los que afecten) en verde. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
