# Auditoría de movimiento y animación (previa a F21–F24)

Diagnóstico pedido por `PULIDO_MECANICAS_V2.md` §12. Fecha: 2026-12-07. **Nada de esto se implementa hasta que Fabri lo
apruebe.** Complementa `AUDITORIA_ANIMACION.md` (F1: gestos de poder y clips del monigote).

## 0. Punto de partida

- Medido sobre `develop` `7482e81` (incluye L14, L15 vida y resistencia, L24 y G4).
- La rama `F21-locomocion` (sale de `b8308ef`, 12 commits atrás) tiene un primer bloque **sin commitear y sin aprobar**:
  inclinación en curvas y frenadas, cabeza que sigue a la cámara, respiración agitada y espera agachada. Antes de seguir
  hay que traer `develop`.

| Sistema | Archivo | Qué hace |
|---|---|---|
| Trayectoria (autoridad) | `src/character/controller.js` | cápsula cinemática: suelo, salto, rodar, parkour, colgarse, balanceo, nado, golpes |
| Pose de referencia | `src/character/stickman.js`, `ragdoll.js` | monigote procedural: todos los estados, incluidos vuelo, nado, ragdoll y levantarse |
| Cuerpo visible | `src/character/skin.js` | Vin: sus clips en tierra y parkour; en lo demás **copia al monigote** |
| Elección de clip | `src/character/moves.js`, `gestures.js`, `hands.js` | variantes por turno, gestos de torso, dedos |
| Capa | `src/character/cloak.js` | solo con `?capa` |
| Resistencia | `src/character/vitals.js` (Lucho) | saltar y rodar gastan; agotada va más lenta |

Contratos que tocan a otros: cambiar cómo se mueve la cápsula es de Lucho; capa, ropa y VFX son de Gabi. Vin no es el
cuerpo por defecto: se elige con V (o `?skin=vin`).

## 1. Inventario real

67 GLB con animaciones en la rama `godot`, **344 nombres de clip distintos**. La web empaqueta 50 (`src/character/vin.glb`).

| Origen | Clips | Mirados | Cómo llegan a Vin |
|---|---:|---|---|
| `meshy/Vin.glb` | 190 | todos, sobre Vin | directos (mismo esqueleto) |
| `meshy/VinCorregida.glb` | 8 (`Vuelo_A`, `Vuelo_B`, `Vuelo_Moneda`) | los 3 de vuelo, sobre Vin | directos |
| `meshy/MistbornHood.glb` | 43 | solo nombres | directos |
| `mixamo/MixamoSpells.glb` | 37 | en su maniquí | falta retarget |
| `mixamo/HeroMixamoXBot.glb` | 21 | **no** (sin malla) | falta retarget |
| `mixamo/MixamoCombat.glb`, `HeroMixamo.glb` | 14 | no (combate) | falta retarget |
| `skaa/SkaaH1.glb` y hermanos | 49 | no | **mismo esqueleto que Quaternius**: el empaquetador ya sabe convertirlo |
| Quaternius UAL 1 y 2 (gratis) | 89 | todos, en su maniquí | `pack-hero.mjs` (`ual_*`) |
| ActionForge | 23 | no | falta revisar |

El paquete de `skaa/` importa mucho: trae `dodge_left/right`, `hit_front/back/left/right`, `crouch_walk`, `swim_*`,
`slide*`, `iron_pull`, `pull_heavy`, `push_heavy` y `laytoidle` listos para convertir. No hace falta cuenta de Adobe.

Los retargets y los 80 clips sin mirar quedan **pendientes**: se revisan sobre Vin antes de usar cada uno.

### Lo que el nombre no dice (visto sobre Vin)

- `Wall_Flip` y `Wall_Push_Jump_and_Flip` son el mismo movimiento; `Run_and_Jump` ≈ `Parkour_Vault_3`;
  `Standard_Forward_Charge` ≈ `Running`.
- `Push_Forward_and_Stop` es empujar un objeto, no frenar. `Rightward_Spin` es girar acostada. `Idle_13` e `Idle_14` son
  guardias de pelea. `Female_Throwing_Stance_Charge` es un avance agachada.
- `Leap_of_Faith` y `Dive_Down_and_Land*` traen mucho desplazamiento propio: hay que quitarles la raíz.
- `Stand_Up1` a `7`, `Arise` y `push_up_to_idle` cubren levantarse boca arriba, boca abajo, de costado, sentada y en
  cuatro apoyos.
- `Axe_Stance` y `Dive_Down_and_Land_2` sirven como **aterrizaje fuerte** (arrodillada y se incorpora).

### Catálogo de Vin por uso (190)

| Familia | Clips |
|---|---|
| Quieta | `Idle_02 Idle_11 Idle_12 Idle_3 Idle_6 Idle_8 Alert Long_Breathe_and_Look_Around Catching_Breath Axe_Breathe_and_Look_Around` |
| Marcha y carrera | `Walking walking_2_inplace Quick_Walk Spear_Walk Walk_Fight_Forward Unsteady_Walk Walking_Scan_with_Sudden_Look_Back Running Standard_Forward_Charge Lean_Forward_Sprint` |
| Giros, arranques, frenadas | `Walk_Turn_Left Walk_Turn_Right Run_Turn_Left Run_Turn_Right Run_to_Walk_Transition Sprint_and_Sudden_Stop Alert_Quick_Turn_Right Combat_Idle_Turn_Left Sword_and_Shield_Alert_Turn_Left Step_Back` |
| Agachada | `Sneaky_Walk Cautious_Crouch_Walk_Forward_inplace Cautious_Crouch_Walk_Left_inplace Cautious_Crouch_Walk_Right_inplace Crouch_Walk_Right_with_Torch Crouch_Walk_Right_with_Torch_inplace CrouchLookAroundBow Female_Throwing_Stance_Charge Female_Throwing_Stance_Charge_inplace` |
| Rodar, deslizar, esquivar | `Roll_Dodge Forward_Roll_and_Fire Roll_Behind_Cover slide_light slide_right Quick_Step_and_Spin_Dodge Stand_Dodge Stand_Dodge_1 Stand_Dodge_2 Stand_Dodge_3 Handstand_Flip Ground_Flip_and_Sweep_Up Thomas_Flair_to_Jump_Up` |
| Salto, caída, aterrizaje | `Regular_Jump Run_and_Jump Jump_with_Arms_Open Jumping_Down Fall1 Fall2 Fall3 Leap_of_Faith Dive_Down_and_Land Dive_Down_and_Land_1 Dive_Down_and_Land_2 Wall_Support_Jump_to_Ground Jump_Down_from_Wall Unicycle_Jump_Dismount Axe_Stance` |
| Parkour y pared | `Parkour_Vault_1 Parkour_Vault_2 Parkour_Vault_3 Jump_and_Grab_Wall Grab_Wall_Midair_Idle diagonal_wall_run Wall_Flip Wall_Push_Jump_and_Flip Step_in_High_Kick` |
| Colgada y barra | `Bar_Hang_Idle Hang_and_Climb_Left Hang_and_Climb_Rght Hang_and_Push_with_Foot Grab_Bar_and_Swing_Forward Fall_from_Bar Rope_Hang_Backflip_to_Crouch` |
| Golpes y caídas al piso | `Hit_Reaction Hit_Reaction_to_Waist Face_Punch_Reaction_1 Face_Punch_Reaction_2 Slap_Reaction Knock_Down Knock_Down_1 dying_backwards Dead Fall_Dead_from_Abdominal_Injury Rightward_Spin Groan_Holding_Stomach_in_Sleep Stand_To_Side_Lying` |
| Levantarse | `Stand_Up1 Stand_Up2 Stand_Up3 Stand_Up4 Stand_Up6 Stand_Up7 Arise push_up_to_idle` |
| Agua | `Swim_Forward Swim_Idle swimming_to_edge` |
| Alomancia y lanzamientos | `mage_soell_cast mage_soell_cast_1 mage_soell_cast_2 mage_soell_cast_3 mage_soell_cast_4 mage_soell_cast_5 mage_soell_cast_6 mage_soell_cast_7 mage_soell_cast_8 Charged_Spell_Cast Charged_Spell_Cast_1 Punch_Forward_with_Both_Fists Punch_Pose Female_Crouch_Pick_Throw_Forward Over_Shoulder_Throw Grip_and_Throw_Down Step_Forward_and_Push Push_Forward_and_Stop Push_and_Walk_Forward Skill_01 Skill_02 Skill_03` |
| Combate (sin uso hasta que haya combate) | `Block1 Block2 Block3 Block4 Block5 Block6 Block8 Block9 Block10 Charged_Axe_Chop Charged_Ground_Slam Charged_Slash Charged_Upward_Slash Combat_Stance Double_Blade_Spin Double_kick_forward Flying_Fist_Kick Heavy_Hammer_Swing Idle_13 Idle_14 Jump_and_Slam_Back_Down Jumping_Head_Scissor_Takedown Punch_Combo Punch_Combo_2 Reaping_Swing Right_Hand_Sword_Slash Rising_Flying_Kick Shield_Push_Left Sword_Judgment Sword_Parry Sword_Parry_Backward Sword_Parry_Backward_5 Sword_Shout Thrust_Slash Two_Handed_Parry Weapon_Combo Weapon_Combo_1 Weapon_Combo_2 Lower_Weapon_Look_Raise Gesture_with_Hand_on_Gun Angry_Ground_Stomp Angry_Ground_Stomp_2 Kick_a_Soccer_Ball` |
| Vida cotidiana (N/A en F21–F24) | `Chair_Sit_Idle_F Sit_Cross_Legged_on_Floor Sit_to_Stand_Transition_F Sit_to_Stand_Transition_M Sit_to_standTransition_Female_2 Stand_to_Sit_Transition_M Step_to_Sit_Transition Walk_to_Sit Stand_Cheer_and_Sit_Down Motivational_Cheer Victory_Cheer victory Discuss_While_Moving Collect_Object Pull_Radish Carry_Heavy_Object_Walk Stand_and_Drink open_door_3` |

## 2. Línea base medida

> **Corrección (2026-12-07):** dos valores de esta tabla estaban mal medidos. El salto de pose al agacharse era del
> monigote, no de Vin, y los 17 cm del deslizamiento salieron de un escenario que chocaba y trepaba una pared. La
> herramienta ya mide los huesos de Vin. Después de F21–F24: giro de 180° esprintando 0 m/s de mediana, rodar 1 cm,
> deslizarse 2 cm y un solo salto de pose (soltar el sprint, 8,3 m/s).

`node tools/move-audit.mjs`, suelo abierto, 60 FPS fijos, Vin puesta.

| Escenario | Pie apoyado (mediana, m/s) | Saltos de pose | Suela bajo el piso |
|---|---:|---:|---:|
| Arrancar a caminar, correr, esprintar | 0 | 0 | 0–1 cm |
| Soltar corriendo | 0 | 0 | 1 cm |
| Soltar esprintando | 0 | 3 (leves) | 4 cm |
| **Invertir 180° esprintando** | **2,9** | 0 | 5 cm |
| Giro de 90° y diagonales | 0 | 0 | 1 cm |
| **Agacharse, andar, pararse** | 0 | **1 (13,4 m/s)** | 5 cm |
| Rodar corriendo / de costado | n/a (gira) | 0 | **10 / 6 cm** |
| **Deslizarse esprintando** | n/a | 0 | **17 cm** |
| Saltar | 0 | 0 | 0 cm |

- La respuesta al input es de 1–2 cuadros (17–33 ms; 83 ms al agacharse): hay que conservarla.
- Al caer de un salto Vin pasa unos cuadros copiando al monigote antes de volver a sus clips.
- Colgada, las manos quedan a 5,5 cm del borde (`npm run skin`).
- El escenario de deslizamiento terminó contra una pared (trepó): repetirlo en un lugar despejado.
- **Sin medir todavía:** contactos en vault y mantle, agua, ragdoll, 30 y 144 FPS, costo de la animación.

## 3. Matriz de cobertura

Estado: **Sí** (hay animación propia aceptable), **Parcial**, **Falta**, **N/A**. Alcance: **A** pulido, **C** necesita
cambiar una regla, **P** propuesta futura. «Monigote» = Vin copia su pose. «Sí» sale del código y de los chequeos:
ninguno está revisado cuadro a cuadro con este criterio.

### F21 — En el piso

| ID | Estado | Alc. | Hoy | Candidato |
|---|---|---|---|---|
| 01 Reposo | Parcial | A | 10 esperas; sin variante de alerta o tras combate | `Alert`, `Catching_Breath` |
| 02 Arranque | Falta | A | solo mezcla por velocidad | propio + inclinación |
| 03 Marcha | Parcial | A | un clip | `walking_2_inplace`, `Quick_Walk` |
| 03/04 De costado y atrás | N/A | C | Vin siempre mira hacia donde se mueve | `dodge_*`, `Cautious_Crouch_*` |
| 04 Trote y carrera | Parcial | A | un clip, sin inclinar en curvas | inclinación procedural |
| 05 Sprint | Parcial | A | un clip | `Sprint_Loop` |
| 06 Frenado | Parcial | A | solo >7,2 m/s; sin elegir pie | `Sprint_and_Sudden_Stop`, `Run_to_Walk_Transition` |
| 07 Pivots | Parcial | A | solo inversión rápida y patina | `Run/Walk_Turn_*` (90°), 180° a mano |
| 08 Giro en el sitio | Falta | A | no gira quieta | solo cabeza y torso (no girar por mirar) |
| 09 Cambios de paso | Parcial | A | fase compartida; sin transiciones | — |
| 10 Agachada | Parcial | A | un clip; salto de pose al pararse | `CrouchLookAroundBow` |
| 11 Esquiva | Parcial | A | rodada girando hacia la tecla | `Stand_Dodge*` (C si no gira) |
| 12 Rodada | Parcial | A | 8 variantes; hunde 10 cm | — |
| 13 Deslizar | Parcial | A | sin fases entrada/salida; hunde 17 cm | `Slide_Start/Loop/Exit` |
| 14 Pendientes | Falta | A | sin IK de terreno | IK de pies y pelvis |
| 15 Escalones | Falta | A | la cápsula sube; los pies no se acomodan | IK |
| 16 Bordes | Falta | A | nada | capa de equilibrio |
| 17 Pasos estrechos | Parcial | A | manos contra la pared quieta | — |
| 18 Soporte móvil | N/A | C | no hay plataformas | — |
| 19 Con capas | Parcial | A | empujar, tirar y moneda sobre las piernas | — |
| 20 Vestimenta | Parcial | A | capa solo con `?capa` | Gabi |

### F22 — Parkour

| ID | Estado | Alc. | Hoy | Candidato |
|---|---|---|---|---|
| 01 Detección | Sí | A | altura, salida libre, pared; sin elegir por ancho | — |
| 02 Superar bajo | Sí | A | 8 variantes espejadas; sin contacto medido | — |
| 03 Vault rápido | Parcial | A | 3 clips; la mano no va al obstáculo | IK de manos |
| 04 Vault controlado | Falta | A | no distingue lento de rápido | `Parkour_Vault_3`, `vault` |
| 05 Obstáculo ancho | Parcial | A | se sube, sin apoyar pies arriba | `ClimbUp_1m_RM` |
| 06 Mantle | Parcial | A | 2 variantes, manos aproximadas | IK + ajuste de trayectoria |
| 07 Aproximación a pared | Parcial | A | correr pared arriba | `Jump_and_Grab_Wall` |
| 08 Captura de borde | Parcial | A | salta a colgada sin animación de captura | `Grab_Wall_Midair_Idle` |
| 09 Colgada quieta | Parcial | A | un clip, pies en el aire aunque haya pared | `Hang_and_Push_with_Foot` |
| 10 Desplazarse colgada | Parcial | A | un clip por lado; manos deslizan | por fases de mano |
| 11 Esquinas | N/A | C | el controlador no dobla esquinas | — |
| 12 Fin de borde | Parcial | A | se detiene sin gesto | — |
| 13 Salir de colgada | Parcial | A | trepar, soltar, impulso atrás | `Rope_Hang_Backflip_to_Crouch` |
| 14 Correr pared | Parcial | A | recta y resbalar; lateral no existe (C) | `diagonal_wall_run` |
| 15 Deslizar pared | Parcial | A | una pose congelada | — |
| 16 Rebote | Sí | A | mortal; una por pared | — |
| 17 Salto entre tejados | Parcial | A | salto genérico | — |
| 18 Bajar | Falta | A | caminar al vacío = caída normal | `Jump_Down_from_Wall` |
| 19 Descenso acrobático | Falta | A | solo `dive` por velocidad | `Leap_of_Faith` sin raíz |
| 20 Geometrías estrechas | Falta | A | como suelo plano | IK |
| 21 Encadenar | Parcial | A | mezcla inercial; sin elegir por pie | — |
| 22 Soporte roto | **Falta (error)** | C | colgada y vault no revalidan: si el apoyo se rompe, sigue (leído en el código, sin reproducir) | regla del controlador (Lucho) |
| 23 Interrupciones | Parcial | A | un empujón fuerte suelta | — |
| 24 Restricciones | Sí | A | rechaza sin espacio o con alero | — |

### F23 — Aire y alomancia

| ID | Estado | Alc. | Hoy | Candidato |
|---|---|---|---|---|
| 01 Despegue | Parcial | A | 8 clips de salto sin distinguir de dónde sale | por velocidad y pie |
| 02 Fases | Sí | A | el clip sigue la velocidad vertical | — |
| 03 Caída | Parcial | A | igual caer que saltar | — |
| 04 Caída libre | Parcial | A | 3 bucles | `Fall1`, `freefall` |
| 05 Preparar aterrizaje | Falta | A | no anticipa | — |
| 06 Aterrizaje suave | Parcial | A | solo casi quieta; corriendo no tiene | `NinjaJump_Land` |
| 07 Medio y fuerte | Parcial | A | fuerte = monigote | `Axe_Stance`, `Dive_Down_and_Land_2` |
| 08 Con desplazamiento | Parcial | A | rodada si va rápido | — |
| 09 Fallido | Parcial | A | choque = monigote | — |
| 10–11 Empujar y tirar | Parcial | A | torso y brazos apuntan; piernas no ceden | `push_heavy`, `pull_heavy` |
| 12 En el aire | Parcial | A | igual | — |
| 13 En parkour | Parcial | A | sin definir colgada o rodando | matriz de §7 de la especificación |
| 14 Salto de acero | Parcial | A | salto genérico | `Vuelo_A` |
| 15–19 Vuelo | Parcial | A | el monigote tiene 5 posturas (`Vuelo_*`, `Fall1/2`); Vin las tapa con un bucle inclinado según la deriva | esos clips, sobre Vin, + fuerza real |
| 20 Varios anclajes | Falta | A | — | resultante física |
| 21–22 Balanceo | Falta | A | monigote | `Grab_Bar_and_Swing_Forward` |
| 23–24 Moneda | Parcial | A | latigazo a mano; sale 0,17 s antes del gesto | `Vuelo_Moneda` en el aire |
| 25 Quemar y avivar | Parcial | A | gesto corto al encender; no al avivar | Gabi VFX |
| 26 Peltre | Falta | A | solo cambia la velocidad | postura |
| 27 Fallo | Falta | A | sin gesto de rechazo | — |
| 28 Aire y entorno | Parcial | A | manos fuera de pared | — |
| 29 Secuencias mixtas | Sin probar | A | — | — |

### F24 — Golpes, recuperación y agua

| ID | Estado | Alc. | Hoy | Candidato |
|---|---|---|---|---|
| 01–02 Golpes leves y medios | N/A | P | no hay combate: solo caídas y choques | `hit_*` |
| 03–04 Golpe fuerte y choque aéreo | Parcial | A | monigote | `Knock_Down*`, `hit_*` |
| 05 Perder el agarre | Parcial | A | cae sin transición | `Fall_from_Bar` |
| 06–08 Ragdoll | Parcial | A | ragdoll del monigote | pasarlo a Vin |
| 09–10 Levantarse | Parcial | A | clips del monigote | `Stand_Up1–7`, `Arise` |
| 11 Entrar al agua | Falta | A | sin transición | — |
| 12–13 Nadar | Falta | A | monigote | `Swim_Forward`, `Swim_*_Loop` |
| 14 Salir del agua | Falta | A | saltando | `swimming_to_edge` (agarre: C) |
| 15–16 Agua y límites | Sin probar | A | — | — |

## 4. Diez huecos, por efecto en el juego y dependencia

1. **No se puede juzgar cuadro a cuadro:** falta cámara lenta, avance de cuadro y un cartel con clip, mezcla y apoyos.
   Sin eso no se puede aprobar con criterio. Desbloquea todo.
2. **Transiciones de tierra:** el giro de 180° patina, pararse desde agachada salta, no hay arranque ni pivote.
3. **Vin copia al monigote** al balancearse, nadar, golpearse, apoyarse y al caer de un salto: cambia de estilo a la vista.
4. **IK de pies en terreno:** pendientes, escalones y bordes (también corrige rodada y deslizamiento hundidos).
5. **Contactos de parkour:** manos al obstáculo y ajuste de la trayectoria visual en vault, mantle y captura.
6. **Aterrizajes:** anticipación, suave corriendo, fuerte propio.
7. **Vuelo y balanceo según la fuerza real:** es la identidad del juego y en Vin es un solo bucle.
8. **Soporte roto** estando colgada o en un vault (error funcional; coordinar con Lucho).
9. **Caída, ragdoll y levantarse** con los clips de Vin.
10. **Agua** con clips propios.

## 5. Fuentes externas

Consultadas el 2026-12-07. Ninguna se descargó ni se probó sobre Vin; de los repositorios se leyó la presentación, no el
código.

| Fuente | Cubre | Permiso visto | Costo | Veredicto |
|---|---|---|---|---|
| Quaternius UAL 2, edición completa | parkour y variantes con y sin raíz (anuncia 130+; tenemos 43) | CC0 | desde US$ 14,99 | **candidato**: mismo esqueleto que ya convertimos |
| Mixamo | transiciones, escalada, reacciones | la página de Adobe respondió 403: sin verificar hoy; `AUDITORIA_ARTE.md` dice usar sí, redistribuir sueltos no | gratis | usar lo que ya está |
| RamsterZ Ultimate Traversal | 385 de escalada y parkour | EULA: sin redistribuir sueltos; **prohíbe proyectos y sistemas de IA**; web no mencionada | US$ 39,99 | **no comprar** sin respuesta escrita del vendedor |
| Rokoko, MoCap Online, Threepeat | varios | no revisados | — | pendiente |

Comprar es decisión del equipo; nada de esto está aprobado.

| Repositorio | Licencia del código | Concepto para adaptar |
|---|---|---|
| `PabloMesquida/three-procedural-locomotion` (probado con r187) | MIT | dónde apoyar talón y punta, IK de dos huesos, predecir el paso |
| `hh-hang/three-player-controller` | MIT | reglas distintas de IK para el pie apoyado y el que va en el aire |
| `AitorSimona/Traverser` (Unity) | MIT | ajuste de trayectoria repartido con pesos |
| `prototypesDeprakash/…TargetMatching` | **sin licencia** | solo la idea: cada acción declara rango de altura y ventana de contacto |
| `orangeduck/Motion-Matching` | MIT; sus datos no son comerciales | no ahora |
| `three` `SkeletonUtils.retargetClip` | la de three | alternativa a nuestro conversor |

## 6. Criterios de aceptación propuestos

| Métrica | Objetivo | Cómo |
|---|---|---|
| Pie apoyado | mediana < 0,3 m/s y deriva ≤ 3 cm por apoyo | `move-audit` (falta sumar la deriva) |
| Saltos de pose | 0 en los escenarios de la tarea | `anim-measure` |
| Suela bajo el piso | ≤ 2 cm (rodar y deslizar ≤ 5 cm) | `move-audit` |
| Manos en un borde | ≤ 4 cm | `skin-check` |
| Respuesta al input | no empeora (≤ 33 ms) | `move-audit` |
| Trayectoria | idéntica antes y después, salvo cambio acordado | posiciones grabadas |
| Sin monigote | 0 cuadros copiando en las mecánicas cubiertas | `skin.move` |
| Aprobación | Fabri, a velocidad normal y en cámara lenta, con y sin capa | a mano |

## 7. Orden y primera entrega

| Paso | Tarea | Contenido |
|---|---|---|
| 1 | F21 | herramienta de inspección (hueco 1) |
| 2 | F21 | frenadas, pivotes y 180°, agachada (huecos 2 y 3 en tierra) |
| 3 | F21 | IK de terreno (hueco 4), rodada y deslizamiento |
| 4 | F22 | contactos de vault, mantle y colgada; avisar a Lucho el hueco 8 |
| 5 | F23 | aterrizajes, después vuelo, balanceo y moneda |
| 6 | F24 | golpes, ragdoll, levantarse y agua |

### Primera entrega (F21.06 y F21.07, con su herramienta)

- **Herramienta:** en el panel de pruebas, cámara lenta (0,25× y 0,1×), pausa, avanzar un cuadro y un cartel con el clip,
  el pie apoyado y la velocidad. No cambia ninguna regla.
- **Movimiento:** frenada elegida según qué pie va adelante; giro de 180° plantando ese pie y girando la cadera;
  pararse desde agachada sin salto.
- **Archivos:** `skin.js`, `moves.js`, panel de pruebas, `tools/move-audit.mjs`. `controller.js` no se toca.
- **Está hecha cuando:** pie apoyado < 0,3 m/s en el 180°, 0 saltos de pose en frenadas y agachada, trayectoria idéntica
  y Fabri la aprueba jugando.
