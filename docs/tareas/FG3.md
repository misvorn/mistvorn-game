---
id: FG3
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [F34, FG2, LG6, G16, G17, G18, G19]
---
## Qué hay que hacer
Revisar y hacer definitivo lo visual que F34 dejó **provisional** (en `develop`).

- **Bruma de partículas** (`src/allomancy/smoke.js`, con three.quarks, MIT): jirones con textura propia (`smoke.png`, generada por nosotros)
  en lugar de las bolas con ruido. Sigue tu criterio: bruma y ondas de aire. Tres piezas: `puff`, `ring` y `streaks`. Cuesta menos de 1 ms por
  cuadro con una nube, un señuelo y un pozo a la vez.
- *(Pasa a LG4–LG9, ver nota del 2026-12-11)* **Efectos de L77 a L82**, que no tenían: Garra, Arrebatar, Pozo, Paso, Frenesí, Posponer, Contragolpe, los tres de latón, los cinco de cobre
  y los tres de bronce. Usan los nombres y colores de tus ramas `G16` a `G19`, que no están mergeadas y son para las habilidades viejas: al
  traerlas, va a haber conflicto en `vfx.js` (`aimed`, `pulse`, `decoy`, `OTHER_EVENTS`).
- **Luz y niebla** (`weather.js`, `paint.js`): la niebla era más clara que el cielo y Vin, una silueta negra. Se cambiaron los colores de
  niebla, sol y ambiente, y Vin tiene un borde de luz (`rimLight`). Las montañas y el volcán se funden en la niebla.
- **Enemigos delante de la cámara:** se deshacen en puntos (`nearFade`).

- *(Pasa a LG4–LG9)* **Cinc (L83) y latón (L84), Ancla de vuelo, Lectura de combate y Postergar** (2026-12-10): efectos provisionales. La barra de Discordia y
  Aplacar y las cargas son un arco y brasas sobre el enemigo (`gaugeSign`).
- **Mira nueva** (`target-hud.js`): trazos que se cierran, esquinas sobre el blanco y rombo donde pega la moneda. El texto sigue opcional.

## Cuándo está hecha
Gabi aprobó o rehízo luz y niebla, la bruma de partículas, los enemigos delante de la cámara y la mira nueva. Lo provisional de cada metal se cierra en LG4 a LG9, y `vfx.js` deja de decir "provisional" cuando se cierra la última.

## Tickets
- [x] 1. (Aprobado por Gabi el 2026-12-12.) Luz y niebla de noche (la bruma todavía es negra; la decisión es blanca y gris, solo de noche).
- [x] 2. (Aprobado por Gabi el 2026-12-12.) Luz y niebla de día (sin bruma).
- [x] 3. (Aprobado por Gabi el 2026-12-12.) Enemigos delante de la cámara (`nearFade`).
- [x] 4. (Aprobado por Gabi el 2026-12-12.) Bruma de partículas (`smoke.js`): confirmar; es la de todos los poderes que Gabi ya aprobó.
- [x] 5. (Aprobado por Gabi el 2026-12-12, sin cambios.) Mira: confirmar; Gabi la rehízo en G24 y FG2.

## Notas
- 2026-12-10 — Fabri — Creada.
- 2026-12-11 — Fabri — F34 ya está en `develop`.
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Gabi): revisarlo por partes, no todo junto. Primero luz y niebla (afecta todo, y ahora la bruma va
  solo de noche, blanca y gris como en los libros); después los efectos por metal en LG4 a LG9, para no tener dos tareas sobre lo mismo. Fabri aprobó
  jugando (2026-12-11) todo lo que hay, también lo que antes no le gustaba, así que nada urge rehacer: queda a criterio de Gabi. Las ramas `G16` a `G19`
  son para habilidades viejas: tomar de ahí los colores, no mergearlas.
- 2026-12-11 — Lucho — Revisión de las tareas de Gabi: esta tarea queda en luz y niebla, bruma de partículas, enemigos delante de la cámara y mira. Los efectos provisionales por metal (L77–L84, Ancla, Lectura, Postergar) los cierra cada tarea de metal: acero e hierro LG4, peltre LG5, estaño LG6, cinc y latón LG7, cobre LG8, bronce LG9. Misma idea que propuso Fabri, para no tener dos tareas sobre lo mismo.
- 2026-12-12 — Gabi — Empezada en la rama `FG3-luz-y-niebla`. Un ticket por vez.
- 2026-12-12 — Gabi — Ticket 1, la noche (a prueba). Pedido: niebla menos maciza, siniestra y bien oscura, tipo soulslike, con nubes
  de verdad, al azar, que cambian de forma y se mueven por todos lados. Hecho: `src/world/night-mist.js`, 130 nubes sueltas gris
  ceniza en una sola llamada de dibujo, cada una con su rumbo; nacen, se retuercen y se deshacen, se abren cerca de la cámara y
  contra el piso. Cielo, luna, ambiente y velo de distancia más oscuros (`weather.js`); halo cálido en los faroles
  (`metal-props.js`) y borde de luz en los NPC, solo de noche (`paint.foeRim`). El estaño aparta las nubes.
  `sightRange` (cuándo te ven los enemigos) no cambió; el velo parejo que ve el jugador es un 40 % más ralo. De día no cambió nada.
  Costo: sin diferencia medible en el laboratorio (placa Intel integrada, ~50 ms por cuadro con y sin nubes); falta verlo jugando.
  Para otra tarea: en `?en=-100,172` hay un bloque liso sin material que de noche resalta con la luna.
- 2026-12-12 — Gabi — Ticket 1: pidió al menos 50 % más de nubes, con poca y con mucha niebla, y más oscuras. De 130 pasan a 220 con
  poca y 300 con mucha (110 sin niebla), y a casi la mitad de claridad. Costo con 300, en el laboratorio: 37,5 y 40,9 ms por cuadro con
  nubes y 37,3 sin (el margen de la medición); falta verlo jugando.
- 2026-12-12 — Gabi — Ticket 1: pidió el doble y que casi no se vea para arriba. 440 nubes con poca niebla y 600 con mucha; la mitad son altas
  (6 a 24 m), grandes y más densas, y hacen de techo. Costo con 600, en el laboratorio (Intel integrada): unos 5 ms más por cuadro
  (42 contra 37). Si en alguna PC pesa, bajar `clouds.count` en `weather.js`. A mirar jugando: volar de noche entre los techos.
- 2026-12-12 — Gabi — La bruma de noche, ampliada (a prueba): cinco niveles que suben con el clima; el 1 es la que aprobó (440 nubes) y cada uno tiene
  50 % más: 440, 660, 990, 1485 y 2228, además más espesas y más cerca tuyo. Despejado 1, ceniza 2, lluvia 3; con mucha niebla, dos más
  (`mistLevel` en `weather.js`). Cambian de a poco, no saltan. Nubes 50 % más oscuras. El ruido pasó a una textura: el nivel 5 cuesta unos
  4 ms por cuadro en el laboratorio (Intel integrada), menos que las 600 de antes. `?bruma=1..5` lo fija.
  Para Lucho, a conversar: `sightRange` no mira el nivel, así que en el 5 te pueden ver antes de que vos los veas.
- 2026-12-12 — Gabi — La ceniza, también en cinco niveles (a prueba), de día y de noche: 1800 copos (la leve de siempre), 2700, 4050, 6075 y 9113, cada
  nivel con copos más grandes, más opacos y más revueltos por el viento, y más ceniza posada. Despejado o lluvia 1 (con mucha niebla, 2); clima de
  ceniza 3 sin niebla, 4 con poca y 5 con mucha (`ashLevel` en `weather.js`). `?ceniza=1..5` lo fija. Los copos, a la mitad de claros de noche.
  Corregido: con ceniza o lluvia, la noche se aclaraba (la niebla de distancia usaba los grises del día). Costo sin medir.
  Visto, ya estaba antes de FG3: la lluvia son pocas gotas cortas y sueltas; casi no parece lluvia.
- 2026-12-12 — Gabi — Aprobados los cinco niveles de bruma y los cinco de ceniza. Sin correr `npm run check` (a pedido de Gabi). Sigue el ticket 2 (el día).
- 2026-12-12 — Gabi — Ticket 2 (el día), a prueba: atardecer rojo permanente. Cielo rojo ocre con nubes de ceniza oscuras, sol rojo apagado (al sudoeste),
  luz baja ocre con la sombra fría, lejanía de polvo rojizo y sin bruma. Con más ceniza el cielo se cierra y el sol se apaga. Copos grises.
  Error viejo corregido, para que lo sepan Lucho y Fabri: el sol y la luna alumbraban desde abajo del piso (`weather.js`, -100 en vez de 100),
  por eso el suelo no recibía luz ni había sombras. Se agregó `bias` a la sombra en `main.js` y se bajó la luna para que la noche siguiera oscura.
  La sombra llega a 40 m de la cámara, como antes. `sightRange` no cambia. Costo sin medir; sin correr `npm run check`.
- 2026-12-12 — Gabi — Ticket 3 (el enemigo que tapa la cámara), a prueba: entre 2,3 y 0,8 m de la cámara el cuerpo se abre en manchas de bruma que se
  mueven, y queda siempre la silueta en puntos finos (humo oscuro de día, ceniza clara de noche). Desde que arranca un ataque hasta que pega,
  la silueta se marca (`threaten` en `paint.js`, con los eventos de `NPC_EVENTS`). Sirve para soldados, alománticos, koloss y la lanza.
- 2026-12-12 — Gabi — Ticket 4 (bruma de los poderes), a prueba: no cambia la forma. Corregidos dos efectos colaterales de la noche nueva: la bruma de los
  poderes tomaba su brillo de la niebla de distancia y había quedado a la mitad (`lit` en `smoke.js`, ahora 0,85 de noche), y las nubes se dibujaban
  encima de los efectos, la ceniza y la lluvia (`renderOrder` de `night-mist.js`).
- 2026-12-12 — Gabi — Cerrada: los cinco tickets aprobados por Gabi y mergeada a develop, sin los chequeos de la regla 15 (pedido de Gabi); solo build y
  pasadas sueltas en el laboratorio, sin errores de página. Lo provisional que queda en `vfx.js` es de cada metal (LG4 a LG9). Queda para más adelante: la
  lluvia son pocas gotas sueltas.
