# Auditoría de animación (F1)

Fecha: 2026-12-06, sobre `develop` y la rama `godot`. Estados: **sirve** (se usa o se puede usar tal cual),
**retocar** (existe, pero falta trabajo), **falta** (no hay clip). "Sirve" habla del archivo y del esqueleto, no de
una prueba jugando de cada poder.

## Resumen

- Clips del monigote (`src/character/clips.json`): 42 (21 sirve, 21 retocar, 0 falta).
- Gestos de poder de Godot (`HeroClips.SKILLS`): 29 (13 sirve, 16 retocar, 0 falta).
- Los gestos de feruquimia (`feru_*`) quedan fuera: está pausada.
- Habilidades activas sin gesto en Godot: 3 (`iron_hook`, `pewter_charge`, `pewter_slam`). Pasivas sin gesto: 12.
- La web ya tiene gestos para empujar, tirar y lanzar (tres variantes de cada uno) y para encender metales, **en el
  monigote**. Vin los copia hueso a hueso: para F4 falta que reproduzca el clip sobre su esqueleto.

## Gestos de poder (antecedente de Godot)

"Vin" = el clip está en `Vin.glb`, mismo esqueleto: se agrega con `tools/pack-hero.mjs`. Mixamo y ActionForge usan
otro esqueleto: hay que adaptarlos antes de usarlos sobre Vin.

| Gesto | Clip | Tramo y golpe | Origen | Estado | Habilidades que lo usaban |
|---|---|---|---|---|---|
| `steel_push` | `Punch_Forward_with_Both_Fists` | 0.3–0.6, golpe 0.45 | Vin | sirve | `steel_light_push` |
| `iron_pull` | `mage_soell_cast_3` | 0.1–0.6, golpe 0.27 | Vin | sirve | — |
| `pull_heavy` | `mage_soell_cast_3` | 0.1–0.6, golpe 0.27 | Vin | sirve | `iron_pull` |
| `coin_flick` | `overhandthrow_adjusted` | 0.12–0.36, golpe 0.29 | ActionForge | retocar | `steel_combat_coin` |
| `coin_wave` | `frisbee_throw_mx` | 0.27–0.47, golpe 0.44 | Mixamo | retocar | `steel_coin_burst` |
| `field` | `mage_soell_cast_1` | 0.2–0.65, golpe 0.5 | Vin | sirve | `steel_magnetic_field`, `copper_shared`, `bronze_pulse` |
| `coin_shield` | `mage_soell_cast_6` | 0.1–0.7, golpe 0.4 | Vin | sirve | `steel_coin_shield` |
| `coin_magnet` | `mage_soell_cast_7` | 0.3–0.9, golpe 0.55 | Vin | sirve | `iron_coin_magnet` |
| `spear` | `mage_soell_cast_3` | 0.1–0.6, golpe 0.27 | Vin | sirve | `steel_spear` |
| `burn_focus` | `mage_soell_cast_6` | 0.1–0.45, golpe 0.35 | Vin | sirve | `copper_vanish`, `copper_decoy`, `copper_ghost` |
| `pewter_flex` | `Charged_Spell_Cast` | 0.1–0.45, golpe 0.23 | Vin | sirve | — |
| `drink` | `Stand_and_Drink` | 0.2–0.6, golpe 0.55 | Vin | sirve | — |
| `hunter_mark` | `pointing_forward_mx` | 0.25–0.62, golpe 0.45 | Mixamo | retocar | `tin_mark` |
| `tin_focus` | `thinking_mx` | 0.10–0.66, golpe 0.25 | Mixamo | retocar | `tin_focus` |
| `clear_mind` | `focus_mx` | 0.20–0.80, golpe 0.55 | Mixamo | retocar | `tin_clear_mind`, `brass_peace` |
| `extreme_senses` | `looking_around_mx` | 0.05–0.85, golpe 0.35 | Mixamo | retocar | `tin_extreme`, `bronze_hunt` |
| `iron_drag` | `rope_pull_mx` | 0.15–0.52, golpe 0.30 | Mixamo | retocar | `iron_drag` |
| `disarm` | `rope_pull_mx` | 0.17–0.32, golpe 0.28 | Mixamo | retocar | `iron_disarm` |
| `mass_yank` | `magic_pull_blast_mx` | 0.15–0.52, golpe 0.48 | Mixamo | retocar | `iron_mass_yank`, `bronze_counter` |
| `fury` | `roar_mx` | 0.15–0.85, golpe 0.35 | Mixamo | retocar | `pewter_fury` |
| `zinc_fury` | `angry_point_mx` | 0.05–0.45, golpe 0.2 | Mixamo | retocar | `zinc_fury` |
| `zinc_panic` | `magic_pull_clap_mx` | 0.4–0.75, golpe 0.6 | Mixamo | retocar | `zinc_panic` |
| `zinc_greed` | `Over_Shoulder_Throw` | 0.1–0.35, golpe 0.2 | Vin | sirve | `zinc_greed` |
| `zinc_tame` | `reaching_out_mx` | 0.2–0.9, golpe 0.7 | Mixamo | retocar | `zinc_tame` |
| `zinc_storm` | `burst_open_mx` | 0.05–0.65, golpe 0.5 | Mixamo | retocar | `zinc_storm` |
| `brass_calm` | `reaching_out_mx` | 0.2–0.8, golpe 0.6 | Mixamo | retocar | `brass_calm` |
| `brass_dishearten` | `Grip_and_Throw_Down` | 0.45–0.9, golpe 0.78 | Vin | sirve | `brass_dishearten` |
| `brass_yield` | `spell_simple_enter` | 0.0–1.0, golpe 0.8 | ActionForge | retocar | `brass_yield` |
| `brass_crowd` | `Push_Forward_and_Stop` | 0.1–0.9, golpe 0.8 | Vin | sirve | `brass_crowd` |

## Clips que hoy usa la web

| Clave | Origen | Clip | Estado | Motivo |
|---|---|---|---|---|
| `idle` | Vin | `Idle_11` | sirve | Vin reproduce el clip propio |
| `walk` | MistbornHood | `Walking` | sirve | Vin reproduce el clip propio |
| `run` | MistbornHood | `Running` | sirve | Vin reproduce el clip propio |
| `sprint` | MistbornHood | `RunFast` | sirve | en el monigote; Vin usa otro clip para esa acción |
| `jump` | MistbornHood | `Regular_Jump` | sirve | Vin reproduce el clip propio |
| `vault` | Vin | `Parkour_Vault_1` | sirve | Vin reproduce el clip propio |
| `vault2` | Vin | `Parkour_Vault_2` | sirve | Vin reproduce el clip propio |
| `vault3` | Vin | `Parkour_Vault_3` | sirve | en el monigote; Vin usa otro clip para esa acción |
| `rise` | VinCorregida | `Vuelo_A` | retocar | vuelo o balanceo: Vin copia al monigote |
| `fly` | VinCorregida | `Vuelo_B` | retocar | vuelo o balanceo: Vin copia al monigote |
| `soar` | VinCorregida | `Vuelo_Moneda` | retocar | vuelo o balanceo: Vin copia al monigote |
| `freefall` | Vin | `Fall1` | sirve | Vin reproduce el clip propio |
| `glide` | Vin | `Fall2` | sirve | Vin reproduce el clip propio |
| `swing` | Vin | `Grab_Bar_and_Swing_Forward` | retocar | vuelo o balanceo: Vin copia al monigote |
| `land` | Vin | `Charged_Ground_Slam` | retocar | caída, golpe y levantada: Vin copia al monigote |
| `prone` | Vin | `push_up_to_idle` | retocar | caída, golpe y levantada: Vin copia al monigote |
| `arise` | Vin | `Arise` | retocar | caída, golpe y levantada: Vin copia al monigote |
| `hit` | Vin | `Hit_Reaction_to_Waist` | retocar | caída, golpe y levantada: Vin copia al monigote |
| `throw2` | Mixamo | `frisbee_throw_mx` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `throw3` | Vin | `Female_Crouch_Pick_Throw_Forward` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `push2` | Vin | `mage_soell_cast_7` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `push3` | Vin | `mage_soell_cast_3` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `pull2` | Vin | `mage_soell_cast_7` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `pull3` | Vin | `Punch_Forward_with_Both_Fists` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `shout` | Vin | `Sword_Shout` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `flex` | Mixamo | `taunt_flex_mx` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `focus` | Vin | `mage_soell_cast_1` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `reach` | Vin | `mage_soell_cast_8` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `flip` | Vin | `Wall_Flip` | sirve | Vin reproduce el clip propio |
| `stop` | Vin | `Sprint_and_Sudden_Stop` | sirve | Vin reproduce el clip propio |
| `slip` | Vin | `Fall_from_Bar` | sirve | Vin reproduce el clip propio |
| `ledge` | Vin | `Bar_Hang_Idle` | sirve | Vin reproduce el clip propio |
| `shimmyL` | Vin | `Hang_and_Climb_Left` | sirve | Vin reproduce el clip propio |
| `shimmyR` | Vin | `Hang_and_Climb_Rght` | sirve | Vin reproduce el clip propio |
| `wait1` | Vin | `Idle_13` | sirve | en el monigote; Vin usa otro clip para esa acción |
| `wait2` | Vin | `Long_Breathe_and_Look_Around` | sirve | Vin reproduce el clip propio |
| `wait3` | Vin | `Idle_14` | sirve | en el monigote; Vin usa otro clip para esa acción |
| `breath` | Vin | `Catching_Breath` | sirve | Vin reproduce el clip propio |
| `psprint` | Vin | `Lean_Forward_Sprint` | sirve | Vin reproduce el clip propio |
| `throw` | ActionForge | `overhandthrow_adjusted` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `push` | Vin | `Punch_Forward_with_Both_Fists` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |
| `pull` | Vin | `mage_soell_cast_3` | retocar | gesto de poder: Vin lo copia del monigote, no usa el clip |

Vin además usa clips propios que el monigote no tiene (ver `src/character/moves.js`): vallas y vaults, voltereta en el
aire, mortal de pared, deslizamientos, rodadas, aterrizajes y el sigilo.

## Parkour y salas de práctica

| Sala (`?sala=`) | Qué se prueba | Estado de Vin |
|---|---|---|
| `parkour` | Saltar, trepar, colgarse, pared | Clips propios, aprobado en F2. La valla de 0,45 m no se salta ni se sube. |
| `acero`, `hierro`, `lanzamiento` | Empujar, tirar, monedas | Gestos copiados del monigote (F4). |
| `balanceo`, `vuelo` | Balanceo y vuelo | Copia del monigote; sin probar a mano con Vin. |
| `sigilo`, `detectar` | Agacharse, sentidos | Sigilo con clip propio. |

Las ocho salas cargan y pasan `npm run check` (`rooms-check`).

## Defectos y pendientes

1. Poderes, balanceo, vuelo, nado, ragdoll y levantada: Vin copia al monigote, con torsión de antebrazo, dedos y cabeza
   rígidos.
2. Sin imágenes residuales ni capa con Vin; el contorno de legibilidad no se aplica a la malla.
3. Valla de 0,45 m de la sala de parkour: ni salto ni escalón. Causa sin investigar (el controlador es área de Lucho).
4. Pies: el anclaje se probó en terreno plano; falta escaleras y pendientes.
5. `bake-clips.mjs` toma como `chest` el hueso `Spine`, que en `VinCorregida` es el más bajo de la columna: revisar los
   clips de vuelo.
6. El monigote mezcla clips de modelos distintos (`walk`, `run`, `sprint`, `jump` de `MistbornHood`; `rise`, `fly`,
   `soar` de `VinCorregida`): comprobar que las proporciones no se noten.
7. **Licencias sin auditar:** Meshy, Mixamo y ActionForge. Bloquea distribuir, no desarrollar.
