---
id: LG3
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L71, LF4, G12, G13, G14, G15, G16, G17, G18, G19]
---
## Qué hay que hacer
Limpiar tus efectos de las habilidades que se retiran (31: el Imán de monedas volvió como sexta de hierro, L90, en `docs/habilidades/PLAN_V2.md` sección "Habilidades retiradas"): `src/allomancy/vfx.js`, `src/ui/glyphs.js` (íconos), `tools/steel-vfx-sheet.mjs` y lo que sea tuyo (G12 a G15). Borrá lo retirado; lo que sirva para una habilidad nueva renombralo y anotalo (ver "Adapta" de la tabla). G16 a G19 ya están cerradas (reemplazadas por LG7, LG8 y LG9). Ojo: `pewter_strike` de `vfx.js` hoy lo usa el chispazo del cuerpo a cuerpo (`impact` al pegar el jugador): renombralo o pasalo al chispazo, no lo borres a ciegas. Los íconos nuevos de `glyphs.js` son de LG10; acá solo se borran los de las retiradas.

## Cuándo está hecha
Sin referencias a ids retirados en tus archivos y `npm run check -- steel` (y los que afecten) en verde. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF4) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión de las tareas de Gabi: baja de alta a media (nada la espera). Hoy siguen en `vfx.js` `steel_coin_burst`, `steel_spear`, `pewter_strike/slam/fury/last_stand` y `tin_focus/clear_mind`; en `glyphs.js`, los íconos de las retiradas; y en `tools/steel-vfx-sheet.mjs`, Ráfaga y Lanza.
