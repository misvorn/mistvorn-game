# Contrato dimensional (preliminar, L7)

Medidas que comparten la lógica (Lucho), el cuerpo y las animaciones (Fabri) y las mallas y escenarios (Gabi).
Salen del código de `develop` al 2026-12-06: si un número cambia en el código, se cambia acá en la misma tarea, y
quien lo cambia avisa en las tareas que lo usan. Preliminar: se consolida después de probarlo con el personaje real
(F2, G2), según el orden crítico de H1 (PLANIFICACION, sección 24.4).

## Escala y ejes

- 1 unidad = 1 metro. Y hacia arriba. Gravedad 9,8 m/s².
- Los modelos se exportan en metros, con el origen en la base (entre los pies en un personaje), apoyados en y = 0.
  Los edificios miran a +z (`src/world/house.js`); hacia dónde mira el personaje se confirma en F2.

## Jugador

| Medida | Valor | Dónde está |
|---|---|---|
| Alto de pie (collider y monigote) | 1,70 m | `controller.js` `HEIGHT`, `stickman.js` `height` |
| Radio del collider (cápsula) | 0,30 m | `controller.js` `RADIUS` |
| Alto agachado | 1,15 m | `CROUCH_HEIGHT` |
| Alto rodando | 0,90 m | `ROLL_HEIGHT` |
| Ojos (pivote de cámara) | 1,60 m | `player.js` `EYE` |
| Pecho (origen de empujar y tirar) | 1,20 m | `steel-iron.js` `STEEL.CHEST` |
| Masa | 70 kg | `STEEL.USER_MASS` |

La malla de un héroe tiene que entrar en la cápsula: 1,70 m de alto (±5 cm) y no más de 0,30 m de radio en el
torso. Brazos y piernas pueden salir de la cápsula al moverse; el collider no cambia con la animación.

### Proporciones del cuerpo (fracción del alto; en metros para 1,70)

| Segmento | Fracción | Metros |
|---|---|---|
| Muslo | 0,245 | 0,42 |
| Pantorrilla | 0,245 | 0,42 |
| Tobillo al piso | 0,045 | 0,08 |
| Pie | 0,12 | 0,20 |
| Columna (pelvis a pecho) | 0,27 | 0,46 |
| Cuello | 0,05 | 0,09 |
| Cabeza | 0,065 | 0,11 |
| Brazo | 0,17 | 0,29 |
| Antebrazo | 0,16 | 0,27 |
| Media cadera | 0,055 | 0,09 |
| Medio hombro | 0,11 | 0,19 |

Son las del monigote (`stickman.js`). Un rig real puede diferir unos centímetros; si difiere más, hay que avisar:
los clips se hornean sobre estas medidas.

### Puntos de anclaje (sockets)

- **Mano derecha:** de donde sale la moneda (`coin_flick`) y donde va el arma de una mano.
- **Mano izquierda:** escudo y segunda daga (en Godot; la web todavía no tiene armas).
- **Pecho (1,20 m):** origen de las fuerzas de acero y hierro.
- **Espalda y cintura:** capa y vainas (equipamiento, sin uso todavía).

## Movimiento

| Medida | Valor | Dónde está |
|---|---|---|
| Caminar / correr / esprintar | 1,6 / 6 / 9 m/s | `WALK`, `RUN`, `SPRINT` |
| Salto parado / corriendo (alto) | 1,0 / 1,5 m | `JUMP_HEIGHT` |
| Salto parado / corriendo (largo) | 2,0 / 3,0 m | `JUMP_DIST` |
| Escalón que se sube solo | hasta 0,35 m | `STEP_UP` |
| Pendiente caminable | terreno hasta 45°; techos y mallas hasta 54° | `FLOOR`, `ROOF_FLOOR` |
| Saltar por encima (vault) | obstáculos de 0,36 a 1,35 m | `VAULT_MIN`, `VAULT_MAX` |
| Trepar una pared | hasta 3,8 m | `CLIMB_MAX` |
| Agarrar un borde | entre 1,6 y 2,6 m sobre los pies | `LEDGE_REACH` |
| Colgado: pies bajo el borde | 2,0 m | `HANG_DROP` |
| Rodar | 7,5 m/s durante 0,75 s | `ROLL_SPEED`, `ROLL_TIME` |
| Nadar | agua de más de 1,3 m | `SWIM_DEPTH` |
| Caída que es aterrizaje fuerte / que lastima | 10,5 / 18 m/s (unos 6 / 17 m) | `EPIC`, `HURT` |

## Escenario

| Medida | Valor | Dónde está |
|---|---|---|
| Alto de un piso de casa | 2,9 a 3,3 m | `house.js` `floorH` |
| Puerta | 1,10 × 2,35 m | `house.js` |
| Antepecho y dintel de ventana | 0,95 / 2,25 m | `SILL`, `HEAD` |
| Muro de casa | 0,35 m | `WALL` |
| Farol | 4,5 m (agarre a 2,6 m) | `metal-props.js` |

Para que el parkour funcione: un muro que se quiere trepar mide menos de 3,8 m; un borde que se quiere agarrar
queda entre 1,6 y 2,6 m sobre donde se para el jugador; una baranda que se salta mide menos de 1,35 m; un escalón
sube como mucho 0,35 m (más alto, rampa o escalera de escalones de 0,35 m o menos).

## Masas (alomancia)

| Objeto | Masa | Dónde está |
|---|---|---|
| Moneda | 0,01 kg | `coins.js`, `metal-registry.js` |
| Jugador | 70 kg | `STEEL.USER_MASS` |
| Lo fijo (farol anclado, rejas) | 1 000 000 kg: no se mueve, te mueve a vos | `FIXED_MASS` |
| Fuerza de empuje a distancia cero | 1800 N | `metals.js` `BASE_FORCE` |
| Alcance de sentir metal | 40 m | `STEEL.SENSE_RANGE` |

Regla: lo que pesa menos que el jugador sale volando; lo que pesa más (o está anclado) lo mueve a él. Un objeto de
metal nuevo declara su masa real en kg al registrarse (`registry.add({ mass })`).

## Malla de referencia: Vin (G2)

`src/character/vin.glb`, la Vin de Meshy (rama `godot`, `assets/meshy/Vin.glb`), empaquetada por `tools/pack-hero.mjs`.
Medida con `node tools/hero-measure.mjs` (2026-12-07):

- **Alto:** 1,70 m en el archivo, de la coronilla (`HeadTop_End`) a la punta del pie (`ToeBase`). La escala va en el
  nodo raíz (`tools/hero-scale.mjs`, que `pack-hero.mjs` ya aplica). Origen entre los pies, apoyada en y = 0, mira a +z.
- **Torso:** 17 cm de radio (entra en la cápsula de 0,30 m). Ancho en pose T 1,65 m, fondo 0,30 m.
- **Malla:** 14.434 triángulos, 66 huesos (esqueleto de Mixamo), textura de 1K; malla y textura pesan 0,86 MB. El resto
  de `vin.glb` (5,7 MB) son los clips.
- **Ojos:** a ~1,55 m (la cámara pivota a 1,60).

Proporciones que se apartan más de 5 cm del monigote (el resto entra):

| Segmento | Monigote | Vin | Por qué |
|---|---|---|---|
| Muslo | 0,42 | 0,36 | cadera más alta (`Hips` a 1,02 m) |
| Tobillo al piso | 0,08 | 0,14 | el hueso `Foot` de Mixamo está arriba del tobillo |
| Pie | 0,20 | 0,11 | `Foot` a `Toe_End` en planta; la suela es más larga que el hueso |
| Cabeza | 0,11 | 0,23 | `Head` arranca en la base del cráneo, no en el centro |
| Brazo | 0,29 | 0,23 | hombros más angostos |

Fabri: los clips horneados sobre el monigote estiran piernas y brazos con IK (`skin.js`), así que esto no rompe nada
hoy, pero conviene tenerlo a mano si un pie o una mano no llega.

**Sockets** (huesos del rig):

| Socket | Hueso | Alto en reposo |
|---|---|---|
| Mano derecha (moneda, arma de una mano) | `RightHand` | brazo en T |
| Mano izquierda (escudo, segunda daga) | `LeftHand` | brazo en T |
| Pecho (origen de empujar y tirar, 1,20 m) | `Spine1` | 1,24 m |
| Espalda (capa) | `Spine2` | 1,35 m |
| Cintura (vainas) | `Hips` | 1,02 m |

## Pendiente de consolidar

- Si los NPC usan el mismo collider o uno por tamaño (koloss).
