---
id: LG3
dueño: Gabi
tipo: vfx
prioridad: alta
estado: no hecho
relacionadas: [L71, LF4, G12, G13, G14, G15, G16, G17, G18, G19]
---
## Qué hay que hacer
Limpiar tus efectos de las habilidades que se retiran (32, en `docs/habilidades/PLAN_V2.md` sección "Habilidades retiradas"): `src/allomancy/vfx.js`, `src/ui/glyphs.js` (íconos), `tools/steel-vfx-sheet.mjs` y lo que sea tuyo (G12 a G15). Borrá lo retirado; lo que sirva para una habilidad nueva renombralo y anotalo (ver "Adapta" de la tabla). Además: **G16, G17, G18 y G19 ya no se hacen** (cinc, latón, cobre y bronce se rehicieron); se reemplazan por LG7, LG8 y LG9. Dejalas como están y anotá en cada una que se descartó; si las querés cerrar, que sea con `estado: hecho` y la nota "reemplazada por LG<n>".

## Cuándo está hecha
Sin referencias a ids retirados en tus archivos y `npm run check -- steel` (y los que afecten) en verde. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF4) ya está en `develop`.
