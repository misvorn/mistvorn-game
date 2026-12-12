---
id: LG4
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L76, L77, L78, LG3, LF5, LG1]
---
## Qué hay que hacer
VFX de acero y hierro nuevos: `steel_shotgun` (abanico de monedas con estela), `iron_claw` (hilo de bruma que arrastra al NPC), `iron_swing` (hilo tenso con el ancla y la soltada), `iron_snatch` (el arma flota y vuelve), `iron_well` (pozo que gira y junta metal). Reutilizá los de las retiradas y de G12/G13 donde sirvan. Revisá de paso LG1 (hilos de acero y hierro).

## Cuándo está hecha
Cada una con su efecto (o anotado que reutiliza), legible en combate. Gabi lo prueba.

## Tickets
Uno por poder, de a uno: Gabi describe el efecto, se confirma, se programa y lo aprueba jugando. Push recién con todos en `[x]`.
- [x] 1. `iron_claw` (Garra): pedido de Gabi (2026-12-10): mira en el centro solo con la Garra en ranura y lista (círculo de línea blanca fina; con a quién agarrar en el rango real, punto blanco adentro con un anillo vacío 3 veces la línea); al usarla, hebra de hierro con un gancho que lo engancha y lo trae, se suelta al llegar; golpe de viento chico al arrancarlo; círculo blanco que gira sobre la cabeza de cualquier aturdido. Aprobado por Gabi el 2026-12-10. (Agrega `ironSkills.clawTarget()`, solo lectura, en el archivo de Lucho.)
- [x] 2. `iron_swing` (Ancla de vuelo): pedido de Gabi (2026-12-10): la hebra con gancho de la Garra, más rápida (0,06 s); al clavarse, golpe blanco azulado y gris (colores del acero) en el ancla, sin chispazo en el pecho; al salir volando, estela de bruma que aletea detrás (hasta 1,2 s). La cámara que ayude al balanceo va en GF2 (Fabri). Aprobado por Gabi el 2026-12-10.
- [x] 3. `iron_snatch` (Arrebatar): pedido de Gabi (2026-12-10): gancho rápido (0,06 s) con golpe fuerte al arrancar el arma; el arma queda colgada del lazo de acero (hebra azul hasta la mano, un 40 % más tenue que la de la Garra, el gancho abstracto: jirones de bruma al azar que apenas dibujan un arco, distinto cada vez (también en Garra y Ancla), y bruma suave y rala alrededor, movida con la mente); en la mira, un anillo que se vacía hasta que se lanza sola; dos avisos antes (vibra el arma y late el anillo, a 0,7 y 0,3 s); a la vuelta golpe fuerte en el enemigo (con freno) o en la pared (esquirlas y polvo). Agrega `ironSkills.held` (solo lectura). Aprobado por Gabi el 2026-12-10 (el mismo gancho en las tres).
- [x] 4. `iron_well` (Pozo gravitatorio): pedido de Gabi (2026-12-10): agujero de bruma que se arma despacio (~1,5 s) con bruma que llega de todas direcciones; núcleo de bruma comprimida en capas que giran (no negro); el aire solo late al instante, chico y dentro de la bruma (al formarse, en cada choque y al cerrarse); bruma que sigue cayendo en espiral, lenta; tentáculos de bruma (cintas en espiral, no bolas) llegan de 6-10 m acelerando y se enroscan en el centro, y siguen cayendo más cortos mientras dura; el núcleo se forma de 0,5 a 1,5 s y se deshace despacio en el último segundo (`ironSkills.wellLeft`, solo lectura); lo que llega al centro revienta en chispas de metal, en dos tandas, con esquirlas, polvo, freno y un sacudón leve (las monedas, chispitas); al apagarse la bruma sale despedida y el aire se dobla apenas. Impresionante sin tapar (es definitivo). Se sacó la esfera provisoria de `iron-skills.js`. Lo de abrirlo a 2-3 m, que se lastimen al chocar y que tarde en atraer va en GL3 (Lucho). Aprobado por Gabi el 2026-12-10.
- [x] 5. `iron_pull` (Tirón básico): pedido de Gabi (2026-12-10): mientras tirás, la hebra de la Garra sin gancho (sale de la mano, llega en 0,08 s, queda tendida; un pulso chico al llegar); mirando, la hebra tenue de siempre (así se distinguen: LG1). `steel-iron.js` deja de dibujar la del tirón agarrado con `steel.ownPull` (la sigue contando). Aprobado por Gabi el 2026-12-10.
  Rehecho a pedido de Gabi (2026-12-11, probándolo en la sala): se tira con las dos manos, una hebra de cada una, 40 %
  menos intensas; el pulso al agarrar queda. También en el aire (el balanceo del tirón). Tu moneda, no: su línea
  sigue en steel-iron.js hasta el ticket 8. Aprobado por Gabi el 2026-12-11.
- [x] 6. `steel_shotgun` (Metralla): pedido de Gabi (2026-12-10): en el disparo, poco: un cúmulo breve de bruma azul que se dispersa con las monedas (sin chispazo en el pecho); cada moneda se lleva un poco de esa bruma como la cola de una estrella, que se apaga cuando pierde fuerza y cae; el impacto, obvio (destello, chispazo azul, onda chica, bruma y un freno corto). Aprobado por Gabi el 2026-12-10.
- [x] 7. `steel_light_push` (Empuje básico): como el Tirón pero azul (Gabi, 2026-12-11): la hebra sale de los puños
  mientras lo agarrás (`push`, `fistsAt`) y hace una onda en el metal al agarrarlo; mirando, la tenue del pecho. Incluye LG1. Aprobado por Gabi el 2026-12-11.
- [x] 8. `steel_combat_coin` (Moneda de combate): mientras la empujás, la hebra azul sale de la mano que la tiró, con
  la intensidad del Empuje; una cola chica que crece mientras el acero la acelera (de 13 a 60 m/s); al pegarle a alguien,
  el impacto de la Metralla más chico; contra pared o piso, la bruma de siempre. Tirar de tu moneda con E: una hebra de
  una mano (no las dos del Tirón). Gabi lo pidió así; aprobado por Gabi el 2026-12-11.
- [x] 9. `steel_coin_shield` (Escudo de monedas): Gabi (2026-12-11): queda como estaba (G12/F34: aro de humo y onda al
  ponerlo, monedas con borde y estela azul, burbuja de aire, soplo al guardarlo, chispazo al desviar). Aprobado por Gabi el 2026-12-11 (sala de prueba 2).
- [x] 10. `steel_magnetic_field` (Campo magnético): diseñado por el agente a pedido de Gabi (2026-12-11: "hacete los
  otros"): queda lo de G12 (onda, burbuja de aire, bruma que gira en el borde) y suma, al devolver una moneda, un
  chispazo azul, una hebra corta del pecho a la moneda y la cola de la Moneda de combate de vuelta; al apagarse, un
  soplo. Aprobado por Gabi el 2026-12-11 (sala de prueba 2).

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-10 — Fabri — Hay un efecto provisional del Escopetazo en `vfx.js` (`blast`, `blasted`): cono de bruma, golpe de aire y polvo. Cambialo o dejalo, como prefieras (LF5).
- 2026-12-10 — Fabri — El Escopetazo provisional no le gusta a Fabri: conviene rehacer el efecto, no partir de este.
- 2026-12-11 — Fabri — Mi parte (LF5) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión: acá entran también los provisionales de hierro (Garra, Arrebatar, Pozo) y el Ancla de vuelo (`vfx.js`, F34/FG3). Nombres vigentes: Metralla de acero `steel_shotgun`, Ancla de vuelo `iron_swing`. La Lluvia de monedas y el Imán son de LG11.
- 2026-12-11 — Gabi — Tickets 1-6 en `develop` (Garra, Ancla de vuelo, Arrebatar, Pozo, Tirón y Metralla); la tarea sigue
  abierta con los tickets 7-10 (Empuje básico, Moneda de combate, Escudo y Campo magnético). Reemplazan los provisionales
  de F34 y LF5 (`yank`, `well`, `swingRope`, `blast`); de LF5 queda `blasted` para el golpe a quemarropa de la Metralla
  (evento `blast`). Ojo: desde F34, `puff` de `vfx.js` es de partículas, así que la estela de la Metralla, la salida del
  Ancla y la bruma del arma arrebatada se ven algo distinto de lo aprobado: revisarlo en juego. Pedidos que salieron de
  acá: GL3 (Lucho, el Pozo más cerca y su ritmo) y GF2 (Fabri, la cámara en el Ancla).
- 2026-12-11 — Gabi — Sala temporal `?sala=efectos-listos` (`src/levels/vfx-room.js`, y su línea en `src/levels/index.js`): la
  cantera de hierro con todos los poderes que ya tienen efecto, en las ranuras a la vez. Se borra al cerrar LG4.
- 2026-12-11 — Gabi — Las salas de prueba: `?sala=prueba-1` (o `efectos-listos`), los tickets 1-8 y el peltre de LG5;
  `?sala=prueba-2`, los tickets 9 y 10 con la Lluvia y el Imán de LG11 y lo que hacen juntos. Se borran al cerrar LG4.
  Pedí G23 (telegraph de todas las habilidades, cuando estén las animaciones).
- 2026-12-12 — Gabi — Aprobado y mergeado a develop (junto con LG4 a LG11). Sin chequeos de la regla 15: Gabi pidió mergear solo con el build y las pruebas cortas del laboratorio. Las salas de prueba (`?sala=prueba-1`, `prueba-2`, `prueba-estano`, `prueba-cinc`, `prueba-laton`, `prueba-cobre`, `prueba-bronce`) quedan en develop por ahora, por decisión de Gabi (excepción a la regla 21). Para Lucho: GL4 (la Lluvia) y GL5 (lo que se tocó de su lógica). Para Fabri: GF3.
