# Plan de habilidades v2 (2026-12-09)

Rediseño de las habilidades de los 8 metales, pedido por Lucho. Reemplaza el alcance de las 48 habilidades de Godot
(`INDICE.md`): quedan **40** (5 por metal) y las demás se retiran. Atium, feruquimia y la segunda etapa siguen pausados.
Es un acuerdo de producto (Lucho, con la lista y las respuestas de esta sesión); Fabri y Gabi lo revisan al leer sus
tareas (`LF4` a `LF9`, `LG3` a `LG10`). Basado en juegos de rol y MMO, respetando el libro: acero e hierro solo mueven
metal, cinc y latón tocan emociones (no pensamientos), el cobre esconde del bronce y protege de las emociones, el
bronce solo recibe pulsos y el peltre potencia el cuerpo y puede postergar el daño.

## Reglas globales

- **Solo PvE** por ahora. Si algo cambia para PvP se revisa más adelante.
- **Activas:** gastan reserva de metal y tienen cooldown. **Pasivas:** funcionan solo con el metal encendido y gastan
  reserva despacio. Las pasivas no ocupan ranura. Siguen las 12 ranuras actuales.
- **Niveles:** cada habilidad tiene 5 niveles (puntos de habilidad). Subirlos mejora rendimiento, baja el consumo de
  metal, sube el daño y baja el cooldown.
- **Dos pozos de puntos:** habilidad y stat. El equipamiento suma a cualquiera de los dos (ej. un anillo: +5 de
  resistencia alomántica y +1 a Pulso). El sistema de equipamiento se **planifica después**; ahora solo hace falta que
  cada ítem tenga la opción "metálico" (`metálico: sí/no`).
- **Stats nuevos** (NPC y jugador): resistencia alomántica, resistencia emocional, resistencia física, sigilo y
  detección. Habrá muchos más después.
- **Resistencia alomántica de un NPC:** alarga el casteo y la barra de la habilidad; con mucha diferencia de nivel o
  de stats, además hay chance de resistir.
- **Estado "reconocido"** (30 s): lo ponen Pulso y Sondeo (bronce). Pulso solo reconoce; **Sondeo** además baja 30 % la
  resistencia alomántica durante 60 s, a un solo NPC.
- **Agarrar con hierro** (Garra, Arrebatar): solo si el NPC lleva algo metálico (el ítem lo dice).
- **Grupo:** las de apoyo afectan a vos, a tus compañeros, aliados y todo lo de tu grupo (en solo, a vos).
- **Daño en área:** solo a enemigos, nunca a aliados.
- **Tiempo:** nunca se frena (ni slow-mo) en ninguna habilidad.
- **Colores:** los de cada metal que ya tiene el código (`metals.js`) y uno más para los ataques sin metal (flecha).

## Las 40 habilidades

`id` en cursiva si es nuevo. "Adapta" = qué se puede reciclar de lo viejo para no dejar código muerto.

| Metal | skill_id | Nombre | Tipo | Qué hace | Adapta |
|---|---|---|---|---|---|
| Acero | `steel_light_push` | Empuje básico | activa | (queda) | — |
| Acero | `steel_combat_coin` | Moneda de combate | activa | (queda, clic derecho) | — |
| Acero | `steel_coin_shield` | Escudo de monedas | activa | (queda) | — |
| Acero | `steel_magnetic_field` | Campo magnético | activa | (queda) | — |
| Acero | *`steel_shotgun`* | Metralla de acero | activa | 5 monedas en abanico angosto, corto alcance, empujón corto | `steel_spear`, `steel_coin_burst` |
| Hierro | `iron_pull` | Tirón básico | activa | (queda) | — |
| Hierro | *`iron_claw`* | Garra | activa | tira de un NPC con metal hasta tu puño y lo aturde | `iron_hook` |
| Hierro | *`iron_swing`* | Ancla de vuelo | activa | ancla, mantenés el tirón, conservás el impulso y al soltar salís | `iron_drag` |
| Hierro | *`iron_snatch`* | Arrebatar | activa | le sacás el arma metálica; con acero se la devolvés | `iron_disarm` |
| Hierro | *`iron_well`* | Pozo gravitatorio | activa | punto que junta metal suelto y NPC con armadura unos segundos | `iron_mass_yank` |
| Peltre | *`pewter_dash`* | Paso de peltre | activa | esquiva rápida con invulnerabilidad corta | — |
| Peltre | *`pewter_riposte`* | Contragolpe | activa | bloqueo justo rompe la guardia y contraataca | `pewter_strike` |
| Peltre | *`pewter_postpone`* | Postergar | activa | 5 s sin perder vida; después se paga en cuotas; si matara, se corta y queda 1 de vida | `pewter_last_stand` |
| Peltre | `pewter_charge` | Embestida | activa | carga con el hombro, derriba; contra pared pega más | (queda) |
| Peltre | *`pewter_frenzy`* | Frenesí | activa | cada golpe seguido suma velocidad de ataque | `pewter_fury` |
| Estaño | `tin_senses` | Sentidos agudos | pasiva | (queda) | — |
| Estaño | `tin_mark` | Marca del cazador | activa | (queda) | — |
| Estaño | `tin_extreme` | Sentidos extremos | activa | (queda) | — |
| Estaño | *`tin_read`* | Lectura de combate | pasiva | el ataque enemigo se marca antes de salir; esquivar justo da un haste (velocidad de movimiento o agilidad) | `tin_focus` |
| Estaño | *`tin_trail`* | Rastro | activa | de los 3 NPC más cercanos: 10 pasos del pasado y 10 del futuro (patrulla) como halo de bruma de estaño que se difumina del pasado al futuro | `tin_ear` |
| Cinc | *`zinc_provoke`* | Provocar | activa | enardece a los cercanos y te atacan a vos; deja 1 carga de cinc | `zinc_fury` |
| Cinc | *`zinc_discord`* | Discordia | activa | un toque; barra de 3 s sobre el NPC (se cancela si lo perdés de vista o te aturden); 10 s de control; sin otro enemigo cerca, se queda quieto; deja 1 carga | `zinc_tame` |
| Cinc | `zinc_contagion` | Contagio | activa | propaga la emoción que ya tiene el blanco a los cercanos; cooldown 30 s; deja 1 carga | (existe como pasiva) |
| Cinc | *`zinc_rally`* | Arenga | activa | aliados en el área: más daño y resistencia al miedo | — |
| Cinc | *`zinc_burst`* | Estallido | activa | a las 3 cargas de cinc (solo cinc) en un NPC, explota en área | — |
| Latón | `brass_calm` | Aplacar | activa | llena una barra de calma; llena, duerme; un golpe despierta (el primero pega más) | (queda, rediseño) |
| Latón | *`brass_field`* | Zona de sosiego | activa | zona de enemigos lentos | `brass_crowd` |
| Latón | `brass_dishearten` | Desaliento | activa | el enemigo hace menos daño y esquiva peor | (queda) |
| Latón | *`brass_relief`* | Alivio | activa | limpia emociones y debuffs de emoción en vos y el grupo | `brass_quiet` |
| Latón | `brass_yield` | Rendición | activa | NPC con < 25 % de vida se rinde y suelta botín | (queda) |
| Cobre | *`copper_cloud`* | Nube de cobre | activa | smoke tipo Jett, 10 s, varias a la vez, gasta cobre mientras exista, cooldown 8 s; vos la ves como arena en el aire, aliados ven siluetas, NPC ven humo y se desorientan | `copper_shared` |
| Cobre | `copper_vanish` | Desvanecerse | activa | invisible a NPC, estilo Rikimaru (Dota 1) para vos y aliados; se rompe al atacar, a los 8 s, si te detectan o te golpean sin querer | (queda, rediseño) |
| Cobre | `copper_decoy` | Señuelo de pulso | activa | clon quieto: silueta de cobre para vos y aliados, réplica real para los NPC; explota al romperse y desorienta | (queda, rediseño) |
| Cobre | *`copper_mirror`* | Espejo mental | activa | inmune a emociones unos segundos y las devolvés | `copper_closed_mind` |
| Cobre | *`copper_step`* | Paso de humo | activa | dash que deja una estela de cobre 5 s; adentro vos y el grupo limpian debuffs y recuperan reserva de metal | `copper_ghost` |
| Bronce | `bronze_pulse` | Pulso | activa | reconoce tipo, metales y nivel de los NPC cercanos (30 s); no baja resistencia | (queda, rediseño) |
| Bronce | *`bronze_probe`* | Sondeo | activa | reconoce a uno solo y le baja 30 % la resistencia alomántica 60 s | `bronze_hunt` |
| Bronce | *`bronze_warning`* | Sentir el golpe | pasiva | flecha en pantalla desde dónde te atacan si viene de > 20 m; color del metal del ataque o color propio (flecha) para los sin metal | `bronze_foresee` |
| Bronce | *`bronze_reserves`* | Leer reservas | pasiva | ves cuánto metal le queda a un alomántico enemigo y cuándo se le acaba | `bronze_rhythm` |
| Bronce | *`bronze_heartbeat`* | Latido compartido | activa | los aliados ven lo que reconociste, 60 s | — |

## Habilidades retiradas (32)

`steel_coin_burst`, `steel_spear`, `iron_drag`, `iron_coin_magnet`, `iron_hook`, `iron_disarm`, `iron_mass_yank`,
`pewter_endurance`, `pewter_strike`, `pewter_slam`, `pewter_last_stand`, `pewter_fury`, `tin_focus`, `tin_ear`,
`tin_clear_mind`, `zinc_fury`, `zinc_panic`, `zinc_greed`, `zinc_tame`, `zinc_storm`, `brass_quiet`, `brass_crowd`,
`brass_peace`, `copper_ambush`, `copper_shared`, `copper_closed_mind`, `copper_ghost`, `bronze_foresee`,
`bronze_rhythm`, `bronze_hunt`, `bronze_resonance`, `bronze_counter`. Se borran del código y de los chequeos; sus fichas
quedan archivadas con estado "retirada" (nada se pierde en el historial). Quien adapte algo reciclable lo hace dentro de
la tarea de la habilidad nueva, para no duplicar ni dejar código muerto.

Nota: en el planteo se habló de "reemplazar la Ráfaga por una Metralla" y de una "Lluvia de monedas". Quedó el
**Metralla** como 5.ª de acero y la Lluvia descartada; si era al revés, se corrige acá.

## Tareas (orden recomendado)

Orden: base → acero, hierro, peltre → estaño, cobre, bronce → cinc, latón. Las tareas de Fabri y Gabi no esperan a
las de Lucho: arrancan con un disparo a mano y se enganchan al integrar (D2).

| Fase | Lucho | Fabri | Gabi |
|---|---|---|---|
| Base | L69 stats y dos pozos · L70 reconocido, resistencia, ítems metálicos · L71 retirar las 32 · L72 árbol de 40 · L73 costo, cooldown y 5 niveles · L74 grupo · L75 aviso de ataque | LF4 limpiar gestos | LG3 limpiar VFX · LG10 UI de stats, íconos y niveles |
| Acero, hierro, peltre | L76 Metralla · L77 Garra y Arrebatar · L78 Ancla de vuelo y Pozo · L79 peltre | LF5 acero y hierro · LF6 peltre | LG4 acero y hierro · LG5 peltre |
| Estaño, cobre, bronce | L80 estaño · L81 cobre · L82 bronce | LF8 estaño, cobre y bronce | LG6 estaño · LG8 cobre · LG9 bronce |
| Cinc, latón | L83 cinc · L84 latón | LF7 cinc y latón | LG7 cinc y latón |
| Sonido | — | LF9 sonido de las nuevas | — |

Integraciones (`LE<n>`): una por metal cuando estén las tres partes. `LE1` (acero) se reduce a Empuje, Tirón, Moneda,
Escudo y Campo; la Metralla entra en una integración posterior.
