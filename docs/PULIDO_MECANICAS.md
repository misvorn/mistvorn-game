# Pulido de mecánicas (F21 a F24)

Lista de trabajo para pulir todo lo que ya existe. Cada ítem se tacha cuando está hecho, visto cuadro a cuadro y probado
por Fabri. No se agregan mecánicas nuevas; atium y feruquimia siguen pausados.

## Material disponible

| Origen | Clips | En la web | Licencia |
|---|---|---|---|
| Vin (Meshy, `godot:assets/meshy/Vin.glb`) | 190 | la mayoría del empaquetado | plan pago, nuestro |
| Mixamo (`godot:assets/mixamo/`) | 72 | ninguno | usar en el juego sí; redistribuir sueltos no |
| Quaternius UAL 1 y 2 | 89 | unos pocos (`ual_*`) | CC0 |
| ActionForge (`godot:assets/actionforge/`) | 23 | ninguno | revisar en `AUDITORIA_ARTE.md` |

Hoy `src/character/vin.glb` lleva 50 clips. Lo que ninguna librería tenga se anima a mano (como el lanzamiento de la
moneda).

## Cómo se da por hecho un movimiento

- Todas las variantes que tengan sentido, elegidas mirando cada clip sobre Vin (no por el nombre).
- Entra y sale sin saltos de pose; los pies no patinan; nada atraviesa el piso, las paredes ni su propio cuerpo.
- Probado en sus combinaciones y casos borde (abajo), con la capa puesta y sin ella.

## F21 — En el piso

| Mecánica | Falta |
|---|---|
| Quieta | variantes por situación (alerta, cansada, mirar alrededor); respirar agitada tras correr |
| Arrancar y frenar | clips de arranque; `Run_to_Walk_Transition`, `Push_Forward_and_Stop`; frenada al soltar según velocidad |
| Girar | `Run_Turn_Left/Right`, `Walk_Turn_Left/Right`, giro en el lugar al mover la cámara; inclinación en curvas |
| Caminar, trotar, correr, esprintar | variantes y transiciones; de costado y para atrás |
| Agachada | andar de costado y para atrás (`Cautious_Crouch_Walk_*`); entrar y salir; quieta mirando |
| Rodar y deslizarse | dirección real (costado y atrás: `dodge_left/right`, `Stand_Dodge*`); encadenar con correr |
| Pendientes, escalones, bordes | pies apoyados con IK; equilibrio al filo; bajar de a un escalón |

## F22 — Parkour

| Mecánica | Falta |
|---|---|
| Saltar obstáculos | `Parkour_Vault_3`, `vault` (Mixamo); elegir según alto, ancho y velocidad |
| Trepar y subirse | `climb_wall`, `Jump_and_Grab_Wall`, correr pared en diagonal; subida rápida y lenta |
| Colgada | quieta con pie en la pared (`Hang_and_Push_with_Foot`), descanso, mirar a los lados, soltarse |
| Desplazarse colgada | esquinas (hacia adentro y afuera), fin del borde |
| Pared | deslizar, rebotar entre dos paredes, `Wall_Push_Jump_and_Flip`, resbalar |
| Bajar | `Jump_Down_from_Wall`, `Leap_of_Faith`, `Dive_Down_and_Land*`, colgarse al caer de un borde |

## F23 — Aire y alomancia

| Mecánica | Falta |
|---|---|
| Saltar y caer | según velocidad y altura; caída larga (`freefall`); preparar el aterrizaje al acercarse el piso |
| Aterrizar | por altura y velocidad; `fall_roll`; de costado y para atrás |
| Empujar y tirar | de pie, corriendo, agachada, en el aire y colgada; contra metal pesado (cuerpo que cede) o liviano |
| Vuelo y salto de acero | posturas por dirección y velocidad (`Vuelo_*`); frenar en el aire |
| Balanceo | agarre, cuerpo en el arco, soltada con envión |
| Moneda | parada, corriendo, en el aire, hacia abajo; la moneda sale en el cuadro del golpe |
| Encender y avivar metales | un gesto corto por metal que no corte el movimiento |

## F24 — Golpes, recuperación y agua

| Mecánica | Falta |
|---|---|
| Caídas fuertes y choques | `Knock_Down*`, `hit_*`, `Hit_Reaction*` según de dónde viene |
| Levantarse | `Stand_Up1-7`, `get_up`, `LayToIdle` según cómo quedó |
| Ragdoll | entrada y salida sin saltos |
| Nadar | `Swim_Forward`, `Swim_Idle`, entrar al agua, `swimming_to_edge` |

## Combinaciones y casos borde (se prueban en cada tarea)

- Rodar, deslizar o saltar justo al borde de un techo, una escalera o el agua.
- Saltar dentro de una frenada, una rodada o un aterrizaje; encadenar parkour sin soltar Shift.
- Empujar o tirar durante: rodar, trepar, colgarse, deslizar por pared, balanceo, caída.
- Moneda durante cada uno de los anteriores.
- Metal que se mueve, se rompe o se queda sin reserva mientras se usa; peltre encendido.
- Dirección contraria de golpe, dos teclas opuestas, perder el foco de la ventana.
- Espacio muy bajo (agachada bajo una viga y tratar de pararse), pasillos angostos, esquinas.
- 30, 60 y 144 cuadros por segundo; cámara pegada a una pared.

## Estado al 2026-12-08

F21 a F24 probadas y aprobadas por Fabri. Esto de la lista quedó fuera; si se quiere, va como tarea nueva.

- **Sin clip propio (se resuelve por código):** arranques, pivotes, giros caminando o corriendo, golpes según el lado,
  caída larga.
- **No existe la mecánica:** andar de costado o para atrás (Vin mira hacia donde va), giro en el lugar con la cámara,
  esquinas del borde, correr la pared en diagonal, trepada lenta y rápida.
- **Clips sin usar:** `Parkour_Vault_3`, `vault` (Mixamo), `Leap_of_Faith`, `swimming_to_edge`.
- **Espera a Lucho:** gesto de fallo (el juego no avisa que un poder falló); apoyo que se rompe colgada o en un vault.
- **Casos borde sin probar a propósito:** espacio muy bajo, pasillos angostos, cámara pegada a una pared, metal que se
  rompe o se queda sin reserva mientras se usa.
