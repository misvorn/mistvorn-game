---
id: LG2
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L51, LF2, GL10, GL11, GL12, GL13, GF5, GF6, G26]
---
## Qué hay que hacer
Cuerpo y señales del koloss de L51: malla o placeholder legible (piel azulada, tamaño), y la señal de sus ataques (la
zona del golpe en área antes de que pegue, el impacto en el piso). Antecedente: `tools/koloss/make_koloss_glb.js` y el
koloss de Godot. Contrato: eventos de ataque de L51; sin entrada, destello genérico.

## Cuándo está hecha
Con `?koloss=1` el koloss se distingue de un soldado y su golpe en área se ve venir. Gabi la aprueba jugando.

## Tickets
- [x] 1. Cuerpo: los modelos de Meshy de la rama `godot` (`assets/meshy/KolossJoven.glb`, 1,5 m, y `KolossAdulto.glb`, 3 m) sobre el monigote, que sigue poniendo los gestos (LF2). (Aprobado por Gabi el 2026-12-13, con el rojo de los golpes más fuerte, el piso roto según el material y los efectos que se doblan con el piso.)
- [x] 2. Furia: crece con los segundos de combate (5 % por segundo, de 0 a 100 % en 20 s): cicatrices que se abren y se ponen rojas, y ojos que se enrojecen y en el frenesí se encienden. (Aprobado por Gabi el 2026-12-15.)
- [x] 3. Quedó abierto después de pegar (recibe ×1,5): bufido de vapor, y al pegarle en la ventana chispazo, polvo oscuro y la carne que se abre. (Aprobado por Gabi el 2026-12-15.)
- [x] 4. Pisadas: poco polvo del color del piso, huella según el piso y el tamaño, piedritas corriendo y temblor desde los 2 m (máximo a los 3). (Aprobado por Gabi el 2026-12-15.)
- [x] 5. Caída al morir: al pegar el cuerpo en el piso, polvo a los costados, el piso rajado o hundido debajo, piedritas y temblor desde los 2 m; ojos y latido que se apagan en 1 s. (Aprobado por Gabi el 2026-12-15.)
- [x] 6. Golpe de frente y golpe al piso: confirmados con el cuerpo nuevo (hechos en FG2). (Aprobado por Gabi el 2026-12-15.)

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del plan para H2 y la limpieza.
- 2026-12-12 — Gabi — FG2 ya está en develop: el koloss tiene zona en el piso, su golpe como nube de polvo y la explosión del golpe al piso. Falta revisar acá el resto de su visual.
- 2026-12-12 — Gabi — Empezada. Hoy el koloss es el monigote marrón estirado. En `godot` hay tres modelos; `assets/koloss/Koloss.glb` no tiene origen anotado, no se usa.
- 2026-12-12 — Gabi — Ticket 1 (cuerpo), a prueba: hasta 2,2 m el joven y de ahí para arriba el adulto, sin arma. `koloss-skin.js` (nuevo) pone el modelo encima del
  monigote y copia sus articulaciones: los gestos de LF2, la lógica y los golpes no cambian. Piel más azul y rajaduras más rojas con la edad. Tirado, baja hasta apoyar
  el lomo. Los `.glb` (0,9 MB cada uno) los arma `tools/pack-koloss.mjs` con los de `godot`. Los efectos que copian el cuerpo (enardecido, Discordia, pulsos del bronce)
  usan la piel si hay (`man.body`, `bodyMeshes` en `vfx.js`). Costo con seis koloss: menos de 1 ms por cuadro contra los monigotes, en el laboratorio.
  Pendiente de Fabri, si se quiere espadón: gestos con arma (hay tres espadones en `godot`).
- 2026-12-13 — Gabi — Pidió más intensidad en el rojo de los golpes del koloss: zona del piso unas 3 veces más fuerte (5 el aplastón) y de un rojo más puro, solo en él
  (`ZONE_POWER`, `KOLOSS_RED` en `vfx.js`). La de los guardias no cambia. A prueba.
- 2026-12-13 — Gabi — Con estaño el koloss se veía entero blanco y de noche el borde era muy fuerte. El estaño pintaba el cuerpo parejo (en un palito se lee como contorno, en un
  cuerpo no): ahora, si lleva piel, va solo en el contorno (`userData.sense`, una línea en `senses.js`; los monigotes igual que antes). Borde nocturno, un tercio.
- 2026-12-13 — Gabi — La zona roja (koloss y guardias) y las grietas del golpe al piso se doblan con lo que haya debajo: rampas, escalones, terreno (`drapeZone`, `floorUnder` en `vfx.js`).
- 2026-12-13 — Gabi — Pidió que el piso roto del golpe fuera realista, con los colores del piso y distinto según el material. `ground-break.js` (nuevo) reemplaza las líneas negras:
  multiplica el color de lo que ya está pintado y rompe las mismas piezas que dibuja `paint.js` (adoquines hundidos, tablas partidas, tejas que faltan, tierra hundida), más pedazos
  levantados con la pintura del piso. Dura 10 s y se cierra. El polvo y los cascotes toman su color. `controller.js`: `cast` ahora devuelve `mat` (de qué es la cara).
  La casa rompible se raja y larga polvo, pero no se rompe: es lógica, GL10 para Lucho.
- 2026-12-13 — Gabi — Ticket 2 (furia), a prueba. Al enfurecerse se encienden las rajaduras de golpe, sale una onda de polvo de los pies y tiembla un poco; después laten como un corazón
  (1,1 a 2,3 por segundo, más rápido cuanta menos vida), con vapor rojizo en hombros y espalda. Su golpe al piso deja las grietas al rojo 1,3 s. Al morir se apagan en 1,4 s.
  Todo adentro de la piel, para no confundirlo con el enardecido del cinc. `rage()` en `vfx.js`, `userData.rage` en `koloss-skin.js`. `?furia`: arrancan a un golpe de enfurecerse. Falta el rugido: GF5 (Fabri).
- 2026-12-14 — Gabi — No le gustó: las rajaduras plateadas del ticket 3 se confundían con la furia, y la furia la quiere roja, latente y creciendo con el combate. Cambios:
  - Furia (ticket 2, de nuevo a prueba): `npc.fury` (koloss.js) sube 5 % por segundo mientras pelea (`KOLOSS.FURY_TIME`, 20 s al 100 %) y baja igual si te pierde. Solo se ve:
    la piel se desgarra (primera versión, reemplazada el 2026-12-15, ver abajo); late apenas, más rápido con más furia.
    Sin brillo ni vapor. Al llegar al 100 %, onda de polvo y temblor; sus grietas del piso, al rojo. `?furia=0..100`: con cuánta arranca. Que también cambie cómo pelea
    (hoy eso pasa con menos del 40 % de vida) es de Lucho: GL11.
  - Queda abierto (ticket 3, a prueba): sin marcas en la piel. El bufido de vapor y, si le pegás en la ventana, chispazo, polvo oscuro y la carne que se le abre ahí un momento.
    De paso: el destello blanco de los golpes (`hit-punch.js`) pintaba al koloss entero; ahora va por el contorno.
- 2026-12-15 — Gabi — Furia rehecha y aprobada (`koloss-skin.js`). No le gustaban las manchas rojas: ahora son cicatrices, tajos sueltos a lo largo del cuerpo
  con costra, carne, labio de piel levantada y moretón azul violáceo, y un dibujo distinto en cada koloss (`seed`, sorteado al aparecer). Con la furia van de cicatriz
  vieja y cerrada (malva, costra oscura) a herida abierta (rojo vivo y mojado, sangre fresca, labio y piel inflamados, un latido rojo apenas), sin saltos. Los ojos
  (ubicados a mano en cada modelo, `EYES`) se enrojecen con la furia y al 100 % se encienden como dos brasas que laten, con un fogonazo al entrar en frenesí.
  El ticket 3 (bufido y golpe en la ventana) va en el mismo commit porque comparte archivos, pero sigue a prueba.
- 2026-12-15 — Gabi — Ticket 3 aprobado jugando. El blanco entero del koloss en el esquive perfecto le parece bien así; no se toca.
- 2026-12-15 — Gabi — Ticket 4 (pisadas) aprobado jugando, con 5 koloss de 3 m. `steps()`/`stomp()` en `vfx.js` detectan cuándo apoya cada pie (la punta baja a lo
  más bajo que llega). Cada pisada: un poco de polvo del color del piso; la huella (`print()` en `ground-break.js`, la misma lámina que multiplica el piso), que en
  tierra se hunde con sombra y terrones, en piedra aprieta la ceniza y desde los 2 m la raja, en madera raspa, y se borra en 9 s (24 a la vez como mucho);
  piedritas desde 2,2 m corriendo; temblor de 0 a los 2 m al máximo a los 3 m, más cerca y corriendo más fuerte. No se vio en tierra en el laboratorio.
- 2026-12-15 — Gabi — Ticket 5 (caída) aprobado jugando. `thud()` en `vfx.js`, a los 0,58 s de morir (la caída de `stickman.js`): `slam()` de `ground-break.js` más chico
  (`few`: menos pedazos), polvo a lo largo del cuerpo hacia los costados, onda baja, piedritas y temblor (0 a 2 m, máximo a 3 m). En `koloss-skin.js` los ojos y el
  latido se apagan en 1 s. Pidió además que el cuerpo no reviente enseguida: que quede tirado unos minutos, como parte del terreno.
- 2026-12-15 — Gabi — Aprobado jugando: el koloss muerto no revienta. Queda tirado como cayó `KOLOSS.CORPSE` (180 s), la ceniza lo tapa en 90 s
  (`buried` en `koloss-skin.js`: primero lo que mira para arriba) y en los últimos 6 s se hunde y se va. Es sólido para el jugador: dos cajas (torso y piernas)
  en `koloss.js` (`onCorpse`) que `main.js` suma a `player.ctl.solids`; dejan de chocar al hundirse. Toca código de Lucho, solo para el koloss: el interruptor
  `npc.corpseLie` en `npc.js` (no se infla ni revienta) y dos líneas en `main.js`. Que lo choquen los NPC y las monedas: GL12.
- 2026-12-15 — Gabi — Ticket 6 aprobado: los dos golpes calzan con el cuerpo nuevo (capturas con 1,7 y 2,9 m), sin cambios. Pidió los ataques con arma
  (espada, espada rota y hacha): GL13 (Lucho, lógica), GF6 (Fabri, gestos) y G26 (Gabi, modelos y efectos). Los seis tickets de LG2, aprobados.
- 2026-12-15 — Gabi — Cerrada: mergeada a develop sin correr `npm run check` (Gabi pidió no correr los chequeos salvo que ella lo pida); compila y las pruebas del koloss en el laboratorio corren sin errores.
