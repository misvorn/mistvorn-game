---
id: LG7
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L83, L84, LG3, LF7, G16, G17]
---
## Qué hay que hacer
VFX de cinc y latón (reemplaza G16 y G17): barra de casteo sobre el NPC (3 s de Discordia y barra de calma de Aplacar, visual), carga de cinc visible sobre el NPC (hasta 3, para Estallido), `zinc_provoke`, `zinc_contagion`, `zinc_rally`, `zinc_burst` (onda), `brass_calm` (sueño), `brass_field` (zona), `brass_dishearten`, `brass_relief` (limpieza) y `brass_yield`. Incluye las marcas o íconos de los estados de L29 cuando son de cinc o latón.

## Cuándo está hecha
Cada habilidad tiene efecto, y las barras y cargas sobre el NPC se leen a distancia. Gabi lo prueba.

## Tickets
Uno por poder; Gabi los prueba todos juntos y dice qué cambiar. Push recién con todos en `[x]`.
- [x] `zinc_provoke` (Provocar). Aprobado por Gabi el 2026-12-12.
- [x] `zinc_rally` (Arenga). Aprobado por Gabi el 2026-12-12.
- [x] `zinc_discord` (Discordia: barra y marioneta). Aprobado por Gabi el 2026-12-12.
- [x] `zinc_contagion` (Contagio). Aprobado por Gabi el 2026-12-12.
- [x] `zinc_burst` (Estallido y cargas). Aprobado por Gabi el 2026-12-12.
- [x] `brass_calm` (Aplacar y sueño). Aprobado por Gabi el 2026-12-12.
- [x] `brass_field` (Zona de calma). Aprobado por Gabi el 2026-12-12.
- [x] `brass_dishearten` (Desánimo). Aprobado por Gabi el 2026-12-12.
- [x] `brass_relief` (Alivio). Aprobado por Gabi el 2026-12-12.
- [x] `brass_yield` (Rendición). Aprobado por Gabi el 2026-12-12.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF7) ya está en `develop`, con efectos provisionales de cinc y latón (FG3).
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de este metal que dejó F34/FG3 en `vfx.js`; FG3 ya no los cubre.
- 2026-12-11 — Gabi — Pasada "sutil y con bruma" (pedido de Gabi, a criterio): sobre los provisionales de FG3, sin rayitas (las lenguas que suben, el Estallido, la Arenga y el Alivio ahora son bruma), hilos, barridos, ondas y nubes a la mitad o menos. Salas `?sala=prueba-cinc` y `?sala=prueba-laton` (el nivel de cada metal con el metal encendido; se borran al cerrar).
- 2026-12-12 — Gabi — Pedido y hecho (a prueba):
  - Arenga: corona de bruma roja difusa que gira sobre la cabeza de los tuyos (y la tuya) mientras dura.
  - Provocar: a los enardecidos, un aura roja muy suave alrededor del cuerpo que late como un corazón (doble latido cada
    1,1 s) y suelta cada tanto un hilo de bruma de los hombros. Sale del estado (`npc.rioted`), así que vale también para
    Contagio. Para distinguirlo del peltre: rojo más hondo, late y se separa del cuerpo; el peltre es el contorno naranja
    fijo pegado al cuerpo (hoy solo en Vin: los NPC no muestran que queman peltre). Si uno quemara las dos cosas, el
    naranja quedaría adentro y el rojo que late afuera. Falta ver un NPC que queme peltre.
  - Contagio: lazo rojo de ella al blanco en 0,3 s; en él, onda suave y bruma roja despedida; a cada uno de alrededor le
    entra la bruma y se consume adentro (0,45 s) y recién ahí se enciende con lo del primero (enardecido: el aura de Provocar).
  - Discordia lograda: clon de sombra roja encima de él (relleno oscuro y un borde que late) mientras lo controlás; los
    hilos de títere siguen.
  - Estallido: brusco: se chupa el aire, destello, chispazo rojo, choque, esquirlas del piso, rayos de impacto y bruma roja
    despedida fuerte, con un anillo por el piso.
  - La cáscara del cuerpo (`bodyShell` en `vfx.js`) copia los palos del monigote cada cuadro: no sirve para la piel de Vin.
- 2026-12-12 — Gabi — Provocar y Arenga se veían iguales (una explosión desde el cuerpo):
  - Provocar: un golpe de aire chico en la boca y un hilo rojo que sale disparado a cada provocado, con un chispazo al
    engancharlo. Sin onda por el piso.
  - Arenga: una columna de bruma roja que sube de ella y una corona que baja a cada aliado y a ella. La corona es
    intensa en todos, ella incluida.
  - Aura de los enardecidos más suave (borde 0,5 → 0,32).
  - El peltre tuyo se nota más: aura 0,6 quemando y 0,9 avivando (antes 0,3 y 0,5). Se prende con F3 en la sala.
  - Los gestos, para Fabri: GF3.
- 2026-12-12 — Gabi — El contorno del peltre (aura.js) pasa al naranja de su metal (0.95, 0.55, 0.25); antes era rojo anaranjado (0.95, 0.3, 0.16) y se confundía con la bruma del cinc. A prueba.
- 2026-12-12 — Gabi — Contorno del peltre más difuminado (4 capas más anchas y tenues en aura.js) y las brumas del peltre (PEWTER_RED en vfx.js) del mismo naranja (0.95, 0.55, 0.25). La onda del Frenesí al máximo sigue roja (FRENZY_RED). A prueba.
- 2026-12-12 — Gabi — Quemando peltre, la abraza una bruma naranja (`pewterHug` en vfx.js): jirones que nacen pegados al torso, brazos y piernas y se enroscan alrededor de ella subiendo; avivando, más seguidos y densos. El contorno difuminado queda por debajo. A prueba.
- 2026-12-12 — Gabi — Peltre: todo un 40 % menos intenso (bruma que abraza: densidad 0,19 + 0,18 avivando; contorno: 0,36 quemando y 0,54 avivando). A prueba.
- 2026-12-12 — Gabi — Peltre: la bruma sale 40 % menos del cuerpo (nace más pegada, se enrosca y sube 40 % más lento, jirones un 20 % más chicos), para que siga la figura. A prueba.
- 2026-12-12 — Gabi — Aprobado y mergeado a develop (junto con LG4 a LG11). Sin chequeos de la regla 15: Gabi pidió mergear solo con el build y las pruebas cortas del laboratorio. Las salas de prueba (`?sala=prueba-1`, `prueba-2`, `prueba-estano`, `prueba-cinc`, `prueba-laton`, `prueba-cobre`, `prueba-bronce`) quedan en develop por ahora, por decisión de Gabi (excepción a la regla 21). Para Lucho: GL4 (la Lluvia) y GL5 (lo que se tocó de su lógica). Para Fabri: GF3.
