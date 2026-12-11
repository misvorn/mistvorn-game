---
id: LG3
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L71, LF4, G12, G13, G14, G15, G16, G17, G18, G19]
---
## Qué hay que hacer
Limpiar tus efectos de las habilidades que se retiran (31: el Imán de monedas volvió como sexta de hierro, L90, en `docs/habilidades/PLAN_V2.md` sección "Habilidades retiradas"): `src/allomancy/vfx.js`, `src/ui/glyphs.js` (íconos), `tools/steel-vfx-sheet.mjs` y lo que sea tuyo (G12 a G15). Borrá lo retirado; lo que sirva para una habilidad nueva renombralo y anotalo (ver "Adapta" de la tabla). G16 a G19 ya están cerradas (reemplazadas por LG7, LG8 y LG9). Ojo: `pewter_strike` de `vfx.js` hoy lo usa el chispazo del cuerpo a cuerpo (`impact` al pegar el jugador): renombralo o pasalo al chispazo, no lo borres a ciegas. Los íconos nuevos de `glyphs.js` son de LG10; acá solo se borran los de las retiradas.

## Cuándo está hecha
Sin referencias a ids retirados en tus archivos y `npm run check -- steel` (y los que afecten) en verde. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-10 — Gabi — Hecha en la rama `LG3-limpiar-vfx`. `vfx.js`: fuera Lanza (`spear`, `spearTrail`, `spearHit`),
  Martillazo, Furia, Último aliento, Golpe reforzado, Foco y Mente despejada; la Ráfaga pasa a `steel_shotgun` (Metralla,
  evento `shotgun`, mismo abanico y bruma); el contorno de la Furia (`aura.js`) lo toma `pewter_frenzy`
  (`frenzyStacks > 0`), y el golpe contra el piso queda en `slamInto` para reciclar. `glyphs.js`: íconos renombrados
  según "Adapta" (Metralla, Columpio, Garra, Arrebatar, Pozo, Frenesí, Lectura, Rastro) y borrados los que no se
  reciclan; los definitivos son LG10. `steel-vfx-sheet.mjs` y `skill-video.mjs` al día. G16-G19 cerradas como
  reemplazadas. Quedan ids retirados solo en archivos de Fabri (`skill-poses.js`, `skin-check.mjs`): son de LF4.
- 2026-12-11 — Fabri — Mi parte (LF4) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión de las tareas de Gabi: baja de alta a media (nada la espera). Hoy siguen en `vfx.js` `steel_coin_burst`, `steel_spear`, `pewter_strike/slam/fury/last_stand` y `tin_focus/clear_mind`; en `glyphs.js`, los íconos de las retiradas; y en `tools/steel-vfx-sheet.mjs`, Ráfaga y Lanza.
- 2026-12-11 — Gabi — Al traer `develop` (revisión de Lucho, LF4, LF5 y lo nuevo de `vfx.js`) se rehízo la limpieza sobre
  lo nuevo: fuera Ráfaga (`steel_coin_burst`, `burst`, `coinHit`), Lanza, Martillazo, Furia, Último aliento, Foco y Mente
  despejada; `pewter_strike` queda (es el chispazo del cuerpo a cuerpo, como avisó Lucho). El Escopetazo provisional de
  Fabri (`blast`) sigue como `steel_shotgun` hasta que entre el efecto de LG4. El Imán de monedas (`iron_coin_magnet`,
  L90) volvió: su ícono se había borrado acá y va con LG10. Chequeos `acero peltre estaño golpe coins steel mira` en
  verde. Cerrada.
