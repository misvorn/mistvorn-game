# Registro de habilidades

Un archivo por habilidad (`<skill_id>.md`), sembrado en L4 desde la rama `godot`: `skill_tree.gd` (lista, árbol,
constantes y descripciones), `hero_clips.gd` (clips) y el gesto que reproducía cada poder en `player.gd` y
`scripts/allomancy/*_powers.gd`. Las claves de gesto no coinciden con los `skill_id`: la columna Gesto es la clave
de `HeroClips.SKILLS` que usaba esa habilidad.

| skill_id | Nombre | Metal | Tipo | Nivel Godot | Gesto Godot | En la web | Alcance |
|---|---|---|---|---|---|---|---|
| `steel_light_push` | Empuje básico | acero | activa | 1 | `steel_push` | sí | activa |
| `steel_combat_coin` | Moneda de combate | acero | activa | 2 | `coin_flick` | sí | activa |
| `steel_coin_burst` | Ráfaga de monedas | acero | activa | 3 | `coin_wave` | — | activa |
| `steel_coin_shield` | Escudo de monedas | acero | activa | 8 | `coin_shield` | — | activa |
| `steel_magnetic_field` | Campo magnético | acero | activa | 12 | `field` | — | activa |
| `steel_spear` | Lanza de acero | acero | activa | 20 | `spear` | — | activa |
| `iron_pull` | Tirón básico | hierro | activa | 1 | `pull_heavy` | sí | activa |
| `iron_drag` | Arrastre | hierro | activa | 4 | `iron_drag` | — | activa |
| `iron_coin_magnet` | Imán de monedas | hierro | activa | 2 | `coin_magnet` | — | activa |
| `iron_hook` | Gancho | hierro | activa | 8 | — | — | activa |
| `iron_disarm` | Desarme | hierro | activa | 12 | `disarm` | — | activa |
| `iron_mass_yank` | Atracción masiva | hierro | activa | 20 | `mass_yank` | — | activa |
| `pewter_endurance` | Resistencia | peltre | pasiva | 1 | — | — | activa |
| `pewter_charge` | Embestida | peltre | activa | 4 | — | — | activa |
| `pewter_strike` | Golpe reforzado | peltre | pasiva | 8 | — | — | activa |
| `pewter_slam` | Martillazo | peltre | activa | 12 | — | — | activa |
| `pewter_last_stand` | Último aliento | peltre | pasiva | 16 | — | — | activa |
| `pewter_fury` | Furia | peltre | activa | 20 | `fury` | — | activa |
| `tin_senses` | Sentidos agudos | estaño | pasiva | 1 | — | sí | activa |
| `tin_focus` | Foco | estaño | activa | 4 | `tin_focus` | — | activa |
| `tin_ear` | Oído agudo | estaño | pasiva | 8 | — | — | activa |
| `tin_mark` | Marca del cazador | estaño | activa | 12 | `hunter_mark` | — | activa |
| `tin_clear_mind` | Mente despejada | estaño | activa | 16 | `clear_mind` | — | activa |
| `tin_extreme` | Sentidos extremos | estaño | activa | 20 | `extreme_senses` | — | activa |
| `zinc_fury` | Ira | cinc | activa | 1 | `zinc_fury` | — | activa |
| `zinc_panic` | Pánico | cinc | activa | 4 | `zinc_panic` | — | activa |
| `zinc_greed` | Avaricia | cinc | activa | 8 | `zinc_greed` | — | activa |
| `zinc_tame` | Domar | cinc | activa | 12 | `zinc_tame` | — | activa |
| `zinc_contagion` | Contagio emocional | cinc | pasiva | 16 | — | — | activa |
| `zinc_storm` | Tormenta de emociones | cinc | activa | 20 | `zinc_storm` | — | activa |
| `brass_calm` | Calma | latón | activa | 1 | `brass_calm` | — | activa |
| `brass_dishearten` | Desaliento | latón | activa | 4 | `brass_dishearten` | — | activa |
| `brass_quiet` | Sosiego | latón | pasiva | 8 | — | — | activa |
| `brass_yield` | Rendición | latón | activa | 12 | `brass_yield` | — | activa |
| `brass_crowd` | Sosegar multitud | latón | activa | 16 | `brass_crowd` | — | activa |
| `brass_peace` | Paz absoluta | latón | activa | 20 | `clear_mind` | — | activa |
| `copper_vanish` | Desvanecerse | cobre | activa | 1 | `burn_focus` | — | activa |
| `copper_decoy` | Señuelo | cobre | activa | 4 | `burn_focus` | — | activa |
| `copper_ambush` | Golpe a traición | cobre | pasiva | 8 | — | — | activa |
| `copper_shared` | Nube compartida | cobre | activa | 12 | `field` | — | activa |
| `copper_closed_mind` | Mente cerrada | cobre | pasiva | 16 | — | — | activa |
| `copper_ghost` | Fantasma | cobre | activa | 20 | `burn_focus` | — | activa |
| `bronze_pulse` | Pulso | bronce | activa | 1 | `field` | — | activa |
| `bronze_foresee` | Anticipar | bronce | pasiva | 4 | — | — | activa |
| `bronze_rhythm` | Ritmo | bronce | pasiva | 8 | — | — | activa |
| `bronze_hunt` | Cazar | bronce | activa | 12 | `extreme_senses` | — | activa |
| `bronze_resonance` | Resonancia | bronce | pasiva | 16 | — | — | activa |
| `bronze_counter` | Contrapulso | bronce | activa | 20 | `mass_yank` | — | activa |
| `atium_shadows` | Sombras del futuro | atium | activa | 1 | — | — | pausada |
| `atium_perfect` | Esquiva perfecta | atium | pasiva | 4 | — | — | pausada |
| `atium_disarm` | Desarme | atium | pasiva | 8 | — | — | pausada |
| `atium_guided` | Monedas guiadas | atium | activa | 12 | `coin_wave` | — | pausada |
| `atium_read` | Leer la pelea | atium | pasiva | 16 | — | — | pausada |
| `atium_eternal` | Momento eterno | atium | activa | 20 | `burn_focus` | — | pausada |

## Huecos y decisiones pendientes

- **Alcance:** las 48 de los 8 metales figuran "activa (a confirmar)" y las 6 de atium "pausada". No hay evidencia en
  `godot` de cuáles son de la "segunda etapa" de la alomancia; lo decide el equipo antes del backlog (L5).
- **Sin gesto en Godot:** `iron_hook`, `pewter_charge` (usaba la arremetida), `pewter_slam` (el aterrizaje),
  `atium_shadows` y las 15 pasivas.
- **Gestos reutilizados:** `brass_peace` (`clear_mind`), cobre ×3 (`burn_focus`) y `copper_shared` (`field`),
  bronce ×3 (`field`, `extreme_senses`, `mass_yank`), atium ×2 (`coin_wave`, `burn_focus`). Fabri decide si
  alcanzan o piden uno propio.
- **Ids que no existen:** la tabla de pedidos vieja (`docs/TAREAS.md` en `godot`) cita `bronze_disrupt` y
  `bronze_track`, que no están en `skill_tree.gd` (quizá eran `bronze_counter` y `bronze_hunt`; sin confirmar).
- **Claves de gesto sin habilidad:** `iron_pull` (la usa `art.gd` para trabajadores), `drink`, `pewter_flex` y
  `burn_focus` (gestos generales).
- **Combinadas:** las 36 combinadas históricas (`mix_catalog.gd`) no entran al registro: no se programan por defecto.
