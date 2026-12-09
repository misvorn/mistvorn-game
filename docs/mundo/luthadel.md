# Luthadel según el plano de los libros (L60)

La ciudad con la distribución del plano de Luthadel de Isaac Stewart (<https://www.mistbornatlas.com/?lang=es>, mapa
"Luthadel"). Parte del plan del mundo: ver [README](README.md) (fuentes, decisiones y tareas), [region.md](region.md),
[interiores.md](interiores.md) y [ambiente.md](ambiente.md).

![Esquema](luthadel.svg)

El esquema (`luthadel.svg`) lo genera `node tools/luthadel-plan.mjs docs/mundo/luthadel.svg`: la ciudad nueva en oscuro,
encima de la muralla y el río de hoy en gris punteado. Los datos de abajo salen del mismo script (si se corrige un punto,
se corrige ahí y se vuelve a generar).

## Escala y ejes

- **Cambió a 1,25 m por píxel en L61 (ver "Cómo quedó")**; las coordenadas de las secciones de abajo, hasta "Otros
  datos", son las de la escala vieja (multiplicar por 5/3). Antes: 0,75 m por píxel del plano (1482 × 1200 px): la muralla quedaba de unos **990 m de oeste a este y 665 m de norte a sur**
  (hoy: 724 × 910 m). Misma superficie aproximada, pero más ancha que alta, como en los libros.
- Origen (0, 0) en la **Plaza de la Fuente**, que reemplaza a la Plaza Central de hoy: el inicio (0, 44) queda cerca de
  donde está; la zona de prueba se corre para dejar lugar a la tienda de Clubs (-45, 26). El norte sigue siendo -z.
- Kredik Shaw deja de estar en una meseta al norte: va al centro-este, junto al río (280, 101).

## Lo que cambia

| | Hoy | Propuesta |
|---|---|---|
| Muralla | Óvalo parejo, 12 puertas | Contorno irregular y dentado, 8 puertas con nombre de metal |
| Río | Corre por el borde este | El Canal cruza la ciudad de norte a sur, con dos puentes y el Canal del Lord |
| Kredik Shaw | Meseta al norte (-4, -328) | Centro-este (280, 101), con los cantones alrededor |
| Plaza | Plaza Central (0, 0) | Plaza de la Fuente (0, 0) |
| Barrios | Nombres inventados (W22) | Los del plano |
| Grandes casas | Venture y mansiones genéricas | Torreones Venture, Hasting, Lekal y Erikeller |

## Muralla y puertas

Contorno (x, z), en orden: `[-379,-135] [-360,-165] [-311,-199] [-266,-217] [-197,-172] [-176,-184] [-146,-206]
[-94,-214] [-49,-225] [4,-236] [56,-232] [71,-221] [131,-172] [191,-154] [266,-154] [280,-161] [311,-172] [356,-165]
[416,-165] [476,-142] [529,-105] [559,-86] [589,-45] [600,15] [600,75] [581,120] [563,180] [559,300] [521,323]
[559,383] [491,405] [465,398] [401,368] [341,364] [296,375] [266,398] [215,405] [146,428] [56,428] [-19,424]
[-105,420] [-146,398] [-199,345] [-221,293] [-236,255] [-311,195] [-364,158] [-386,128] [-386,45] [-390,-45]`.
El río corta la muralla en el norte (~50, -230) y en el sur (~300, 400).

| Puerta | x, z | Puerta de la historia |
|---|---|---|
| Puerta del Acero | -197, -172 (noroeste) | |
| Puerta del Estaño | 280, -161 (norte) | |
| Puerta del Peltre | 559, -86 (noreste) | |
| Puerta del Cinc | 581, 120 (este) | Puerta Este (el ejército koloss) |
| Puerta del Latón | 465, 398 (sureste) | |
| Puerta del Cobre | 215, 405 (sur) | Puerta Sur |
| Puerta del Bronce | -105, 420 (suroeste) | |
| Puerta del Hierro | -386, 45 (oeste) | Puerta Oeste |

## El río (el Canal)

Curso (x, z): `[49,-345] [49,-285] [56,-210] [116,-150] [131,-97] [131,-45] [101,15] [109,90] [146,150] [206,195]
[266,225] [311,255] [319,300] [311,360] [296,435] [281,555]`. Puentes: el de la Muralla Vieja (98, -82) y el del Sur
(326, 263). El Canal del Lord (176, 34) sale hacia Kredik Shaw. Los muelles (289, 345) en el sur, dentro de la muralla.

## Avenidas

Salen de Kredik Shaw y de la Plaza de la Fuente hacia las puertas (x, z):

- Kredik Shaw → calle de la Muralla Vieja (280, -26) → Puerta del Estaño.
- Kredik Shaw → (146, 45) → Plaza de la Fuente → Puerta del Acero.
- Plaza de la Fuente → (-229, 30) → Puerta del Hierro.
- Calle de la Muralla Vieja → puente (98, -82) → (-34, -82) → Plaza de la Fuente.
- Plaza de la Fuente → Cruce Quince (56, 239) → Puerta del Bronce.
- Kredik Shaw → (371, 30) → Puerta del Peltre; → (428, 131) → Puerta del Cinc; → (409, 218) → Puerta del Latón;
  → Puente del Sur → Puerta del Cobre.
- Cruce Quince → (221, 180) → Kredik Shaw.

## Barrios

| Barrio | Centro (x, z) | Zona |
|---|---|---|
| Ashwarrens | -360, -124 | noroeste, skaa |
| Aspen Row | -319, -99 | noroeste |
| The Twists | -214, -56 | oeste, callejones |
| Distrito de los Hoteles | -251, 38 | oeste |
| Puerta Vieja | -112, 158 | suroeste |
| Distrito Comercial | -34, 293 | sur |
| The Cracks | 199, 326 | sur, junto al río, skaa |
| Sootwarrens | 371, -131 | noreste, skaa |
| Blockstreet | 525, 26 | este |
| Distrito Industrial | 450, 173 | sureste, forjas |
| Southbridge | 379, 274 | sureste |
| Brassgate | 476, 359 | sureste |

## Lugares

| Lugar | x, z | Hoy |
|---|---|---|
| Plaza de la Fuente | 0, 0 | Plaza Central (0, 0) |
| Kredik Shaw | 280, 101 | (-4, -328) |
| Cantón de la Ortodoxia | 298, 86 | — |
| Cantón de la Inquisición | 259, 131 | — |
| Cantón de los Recursos | 295, 158 | — (ministerio en 166, -208) |
| Cantón de las Finanzas | 53, 210 | — |
| Torreón Venture | 319, -60 | mansión Venture (-222, -280) |
| Torreón Hasting | 8, 109 | — |
| Torreón Lekal | 407, -34 | — |
| Torreón Erikeller | 143, 225 | — |
| Tienda de Clubs (taller) | -45, 26 | (-60, 189.5) |
| Guarnición de Luthadel | -210, -146 | cuarteles |
| Escondite de Camon | -184, -43 | — |
| Plaza Ahlstrom | 371, -91 | — |
| Cruce Quince | 56, 239 | — |
| Mercado skaa | 34, 424 | mercado (70, -165) |
| Muelles | 289, 345 | dársena |
| Foso de ceniza | -580, 330 (hoy) | sigue como está (la historia) |
| Aldea del sur | -20, 715 (hoy) | plantación skaa (region.md) |


## Las diez grandes casas

En orden de poder (Coppermind: Luthadel). El plano ubica cuatro; las otras seis van en un lugar **propuesto** (amarillo
en el esquema), en barrios nobles o de comerciantes y lejos de las otras.

| Casa | x, z | Origen del lugar |
|---|---|---|
| Venture | 319, -60 | plano |
| Hasting | 8, 109 | plano |
| Elariel | 200, -9 | propuesta |
| Tekiel | -150, 90 | propuesta |
| Lekal | 407, -34 | plano |
| Erikeller | 143, 225 | plano |
| Erikell | 470, 41 | propuesta |
| Haught | -300, 26 | propuesta |
| Urbain | 380, 199 | propuesta |
| Buvidas | -80, 330 | propuesta |

## Otros datos de los libros

- Muralla: la única de una ciudad en todo el Imperio; más símbolo que defensa. Las **8 puertas** están más o menos a la
  misma distancia entre sí y la muralla no es tan alta como para frenar a los koloss si se apilan cadáveres al pie
  (Coppermind: Luthadel).
- La **calzada imperial** sale hacia Fellise, seguramente por la Puerta del Hierro ([region.md](region.md)).
- Casas en bloques: tejas para los ricos, madera a dos aguas para el resto; conventillos skaa; fábricas textiles, forjas
  y refinerías (en el Distrito Industrial). Los torreones nobles están repartidos por la ciudad y Kredik Shaw los domina a
  todos ([ambiente.md](ambiente.md)).
- **The Cracks**: el barrio de la rebelión (Janna), con la **Casa del Rito** del Ministerio (191, 315).
- La **Plaza de la Fuente** y la **calle Kenton** (comercios) están juntas, en el camino de la Puerta del Acero a Kredik
  Shaw ([interiores.md](interiores.md)).
- Hay además un barrio **Grainfield** que el plano no muestra **(a verificar dónde)**.

## Cómo quedó (L61-L63)

Hecho en el juego (los datos viven en `src/world/places.js`, `ground.js`, `city-plan.js` y `luthadel-trace.json`).

**Calco.** La muralla y las calles salen del plano de Nazh (el color) calcado píxel por píxel con
`tools/luthadel-trace.mjs` (`node tools/luthadel-trace.mjs <luthadel.jpg> [carpeta de depuración]` →
`src/world/luthadel-trace.json`): la muralla con sus quiebres (225 vértices) y unas 6000 calles con su ancho medido. La
imagen no se sube al repo (licencia: ver los riesgos de la planificación); solo los datos derivados. El río, el canal, los
puentes, las puertas y los lugares se midieron a mano sobre el mismo plano y el atlas interactivo
(ashy-bay-0be7f8a0f.2.azurestaticapps.net, misma imagen).

**Escala (Lucho, 2026-12-09): 1,25 m por píxel**, no 0,75: con las calles exactas del plano, a 0,75 las manzanas medían
7-19 m y no entraban las casas. La muralla queda de ~1670 m de oeste a este y ~1200 m de norte a sur; salen ~3850 casas.
Lo de afuera se corrió en proporción: el foso a (-920, 420), la aldea del sur a (-20, 900); el suelo llega a ±1536 m. El
lago va donde lo marca el atlas: al este, frente a la Puerta del Cinc, centro en (1260, 160) (Lucho, 2026-12-09).

Se corrieron porque el plano marca un punto y acá cada lugar ocupa su terreno (posiciones en metros, x, z):

| Lugar | Plano o atlas | En el juego | Por qué |
|---|---|---|---|
| Kredik Shaw (colina) | círculo de ~90 m en 468, 163 | 216 × 164 m en 468, 163 | Lo que ya estaba construido (`docs/kredik_shaw.md`) |
| Cantones de la Ortodoxia, la Inquisición y los Recursos | 496, 134 · 420, 215 · 483, 255 | 580, 52 · 380, 272 · 488, 282 | Pegados a la colina, que acá es más grande: en la misma dirección, afuera |
| Torreón Tekiel | 311, -188 (atlas) | 345, -188 | Fuera del río |
| Torreón Hasting | 4, 176 | -62, 176 | Ahí está la pista de balanceo de las pruebas (x = 0, z 108-168); su llano no la toca |
| Torreón Erikeller | 229, 374 | 229, 392 | Fuera del río |
| Plaza de la Fuente | 26 m de radio | 40 × 40 m | Es la explanada del inicio y las pruebas |

Sin lugar en el plano y propuestos: Erikell, Haught, Urbain y Buvidas, la Casa del Rito, los puestos de aplacamiento.
Grainfield sigue sin lugar. Los muelles no tienen barcas; torreones y cantones son macizos por fuera (los
interiores son L64 y L65).

**Mapa grande (M).** Encima de la foto van los nombres del plano con el ícono de su clase, como la leyenda del atlas:
puerta, torreón, palacio, barrio, refugio, cantón, punto de interés, plaza y tienda. Los nombres chicos salen al acercar.

## Lo que se toca (L61-L63)

- **Código**: `ground.js` (muralla, río, llanos), `city-plan.js` (puertas, avenidas, calles, barrios, mansiones),
  `wall.js`, `water.js`, `kredik.js`, `manor.js`, `village.js`, `house.js`, `test-zones.js` (`ZONES` del mapa de la M).
  Las casas se regeneran solas.
- **Chequeos con coordenadas fijas**: `city`, `wall`, `kredik`, `buildings`, `route`, `progreso` y `ground`. `ground`
  comparaba con valores de Godot (`tools/fixtures/ground.json`); se regeneró del suelo nuevo.
