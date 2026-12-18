---
id: FG2
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [FL4, FL5, F28, F30, LG2, GL8, GL9, GF4, GE9, GL16]
---
## Qué hay que hacer
Los efectos del combate cuerpo a cuerpo contra NPC, con los eventos de FL4 (`attack:start`, `attack:hit`,
`attack:end`): el brillo del arma en la anticipación (la señal de que viene el golpe, que no tape la pose), la estela
de la estocada y del barrido, las chispas cuando la lanza pega contra la guardia del jugador o contra metal, el polvo
y el destello del golpe que entra, y la esquiva perfecta (FL5). Sin entrada: destello genérico.

Lo investigado (Fabri, 2026-12-08), para que Gabi elija la herramienta:
- **El juego dibuja con WebGL** (`THREE.WebGLRenderer`, `src/main.js`); solo la física usa WebGPU. Por eso
  **EffekseerForWebGL sí es compatible** (MIT): comparte el contexto de three, se dibuja después de la escena y pide
  `renderer.resetState()`. Lo que no dice su documentación es cómo ordena la profundidad con lo transparente de three.
- La rama `godot` ya tenía Effekseer y efectos hechos (`addons/effekseer`, `assets/effects/effekseer`): se pueden
  reutilizar los `.efkefc` si cargan en la web.
- Alternativa dentro de three: **three.quarks** (MIT, 0.18, three ≥ 0.182) con editor web (quarks.art) y versión
  WebGL y WebGPU; hace billboards estirados (lanzas y estelas), estelas y hojas de sprites.
- Probar un efecto (chispa de lanza contra guardia) con las dos y elegir; ver el peso en el build.

## Cuándo está hecha
Con `?soldados=1`: se lee cuándo viene el golpe sin mirar la barra, el golpe que entra, el bloqueado y la esquiva se
distinguen por efecto, y lo elegido (Effekseer, three.quarks o lo propio de `vfx.js`) queda anotado con el porqué.

## Tickets
- [x] 1. (Aprobado por Gabi el 2026-12-12: zona en el piso y destello en la mira.) Anticipación (`attack:start`): la señal en el arma/cuerpo de que viene el golpe, distinta de la marca de `tin_read` y del aviso de la mira.
- [x] 2. (Aprobado por Gabi el 2026-12-12.) Estela de la estocada (thrust, lunge) y del barrido (sweep) en la fase activa.
- [x] 3. (Aprobado por Gabi el 2026-12-12.) Lanza contra tu guardia o contra metal: chispas (revisar el chispazo de LG5 que ya está).
- [x] 4. (Aprobado por Gabi el 2026-12-12: el golpe al piso del koloss, el golpe común y el destello corregido de la mira.) Golpe que entra: polvo y destello (revisar lo de LG5 y el borde de pantalla de G24).
- [x] 5. (Aprobado por Gabi el 2026-12-12.) Esquiva perfecta (`attack:dodge` con `perfect`).
- [x] 6. Herramienta: three.quarks para las partículas y shaders propios en `vfx.js` (el porqué, en Notas).

## Notas
- 2026-12-08 — Fabri — Creada desde la investigación de combate de NPC (incluye la lista de repos de Fabri:
  Effekseer). Respeta el orden de prioridad de Gabi; no reemplaza G11-G19.
- 2026-12-08 — Lucho — FL4 ya está en develop: `npc.attack = { kind, t, phase, windup, active, recover, at }` y `NPC_EVENTS.on(...)` (`src/character/npc.js`; `window.game.npcEvents` con `?debug`). Ataques del soldado en `ATTACKS` de `guard.js`: thrust, sweep, lunge, más block y backstep (sin fases de anticipación). `attack:hit` trae `hit` (pegó o no) y `result` (hurt, blocked, parry, deflected). Probar con `?soldados=1&hostiles`.
- 2026-12-10 — Gabi — Aviso desde LG5: ya hay un chispazo en el cuerpo a cuerpo del jugador (`vfx.js` `action()`, lee
  `melee.events`): blanco cálido al pegar, gris bloqueado o desviado, blanco grande en el parry, rojizo al recibir.
  Reutilizarlo acá en vez de hacer otro.
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Gabi): usar **three.quarks** y no sumar Effekseer: ya está en el proyecto, dibuja la bruma de F34 y
  evita una segunda herramienta con su propio orden de transparencias. El chispazo de LG5 ya cubre el golpe que entra, el bloqueado y el parry. Falta lo que
  avisa: brillo del arma en la anticipación (`attack:start`), estela de estocada y barrido, y la esquiva perfecta (`attack:dodge`).
- 2026-12-11 — Lucho — Revisión: ojo con `tin_read` (LG6, estaño): también marca el ataque antes de que salga. El brillo del arma en la anticipación es lo que ven todos los jugadores; la marca de `tin_read` es solo para quien lo tiene. Que no se tapen entre sí y que se lean distintos.
- 2026-12-12 — Gabi — Empezada en la rama `FG2-cuerpo-a-cuerpo`. Se hace un ticket por vez.
- 2026-12-12 — Gabi — Ticket 1 (a prueba): ataques básicos sin efecto en el enemigo; el arco de la mira destella en blanco en el momento justo de esquivar o cubrirse. Golpes fuertes: zona roja tenue en el piso que se llena desde el atacante durante la carga (rectángulo estocada, embestida y golpe del koloss; semicírculo el barrido; círculo el golpe al piso) y al llenarse pega; dura la carga (más corta en difíciles). La lógica pasa `shape` y `dir` en `attack:start` (guard.js, koloss.js) y `onlyAttack` para la sala: anotar en GL5. Sala temporal `?sala=prueba-golpes` (una estación por ataque y una con todos; poder=max, difíciles).
- 2026-12-12 — Gabi — Zonas 50 % más transparentes. La mira (destello en el momento justo) aprobada.
- 2026-12-12 — Gabi — Zonas más leves todavía: 0,35 de la intensidad original.
- 2026-12-12 — Gabi — Zonas a 0,21 de la intensidad original. Ticket 1 subido a develop a pedido de Gabi con la tarea todavía abierta (faltan los tickets 2 a 6) y sin chequeos de la regla 15. La sala `?sala=prueba-golpes` queda hasta cerrar FG2.
- 2026-12-12 — Gabi — Ticket 2 (a prueba): la punta de la lanza brilla cada vez más en la carga y da un chispazo 0,12 s (después 0,2 s)
  antes de pegar (aviso); al pegar, estela de bruma sin color de 0,35 s (media luna en el barrido, línea en la estocada y
  la embestida), hebras finas de viento y polvo donde apoya la embestida. Golpes sin metal: nada más. Si el que pega quema
  un metal, la bruma toma la mitad de su color; los alománticos (pegan sin carga) dan un soplo de bruma de su metal al
  golpear de cerca. `guard.js` expone `npc.spear` (GL5). Espadas enemigas: cuando existan, con el mismo `npc.spear`.
- 2026-12-12 — Gabi — Jugando la sala: el barrido se ve bien; el efecto de la embestida y el primer golpe del koloss,
  también. La estocada fallada se ve rara (gesto: GF4) y la embestida falla sola (lógica: GL8).
- 2026-12-12 — Gabi — Ticket 4, el golpe al piso del koloss (a prueba): al llenarse la zona estalla el piso: destello, polvo
  en columna y en nube, cascotes, tierra en corona, onda y bruma corrida más allá del borde, grietas que duran 5 s y
  temblor de cámara según la distancia (respeta la opción de temblor). El piso no se rompe de verdad: no es destructible.
- 2026-12-12 — Gabi — Ticket 2 y golpe al piso del koloss aprobados y subidos a develop, con la tarea abierta (faltan el 3, el golpe común del 4, el 5 y el 6) y sin chequeos de la regla 15.
- 2026-12-12 — Gabi — Ticket 3 (a prueba): `guardClash` en `vfx.js`, donde choca la punta de la lanza. Cubrirse: chispas
  naranja cortas y un soplo de polvo. Parry: destello blanco, chispas hacia el que pegó y onda fina de aire. Guardia rota
  (`hurt` con `broke`): chispas rojizas hacia vos, bruma oscura y un temblor más. El koloss (puños): polvo en vez de chispas.
  Conviven con las chispitas, el sonido y el freno de F32 (`hit-punch.js`, Fabri), que salen también contra el koloss.
- 2026-12-12 — Gabi — Ticket 4, el golpe que entra (a prueba): `bodyBlow` en `vfx.js`, según el ataque y más grande con más
  daño. Estocada y embestida: destello en la punta y polvo que sale por la espalda. Barrido: tajo cruzado a la cintura y
  polvo al costado. Golpe del koloss: nube, onda y temblor más fuerte. Sin sangre (sería decisión de los tres).
- 2026-12-12 — Gabi — Corregido el destello de la mira (ticket 1): salía cuando el golpe ya llegaba y el parry entra hasta
  0,2 s antes. Ahora ocupa esos 0,2 s previos, igual que el chispazo de la lanza, y cuenta con el tiempo del juego
  (`now` en `createTargetHud`). Medido: apretando al verlo, parry 3 de 3 en la estocada.
- 2026-12-12 — Gabi — Ticket 5, la esquiva (a prueba): `watchRolls` guarda la figura al arrancar cada voltereta con un golpe
  en camino y `dodged` la muestra si fue perfecta: silueta de bruma blanca que se deshace en 0,4 s, ráfaga de aire para
  donde rueda, y el que falló con un brillo blanco suave hasta que se recupera. Esquiva común: polvo en el piso. De costado
  contra la estocada y la embestida la lógica casi no la cuenta: GL9.
- 2026-12-12 — Gabi — Ticket 5: pidió más impacto, porque es algo que te salió bien. Se suman a la perfecta: destello donde la
  lanza cruza la figura, la figura estalla en bruma, onda de aire y bruma por el piso, freno corto de la animación (0,07 s
  ella, 0,12 s el enemigo; el tiempo no se frena), empujón de cámara y un brillo blanco breve en los bordes (`paleEdge`).
- 2026-12-12 — Gabi — Ticket 5 aprobado con el impacto.
- 2026-12-12 — Gabi — Ticket 6, la herramienta: **three.quarks** (MIT) para bruma, polvo, chispas y viento, vía `smoke.js`, y
  shaders propios de `vfx.js` para lo que sigue una forma (zonas, estela de la lanza, tajo, silueta). Por qué: three.quarks ya
  estaba en el juego desde F34 para la bruma de todos los poderes, así que no suma peso ni otra forma de dibujar, y los golpes
  quedan con el mismo aspecto que la alomancia. Effekseer no se probó: hubiera sumado otra librería y otro dibujado aparte,
  y con esto alcanzó. Un ataque sin entrada propia usa el chispazo de LG5.
- 2026-12-12 — Gabi — Cerrada: los seis tickets aprobados por Gabi y mergeada a develop, sin los chequeos de la regla 15 (pedido de
  Gabi). La sala `?sala=prueba-golpes` **queda** pese a la regla 21, porque la usan GL8, GL9, GF4 y GE9: borrarla al cerrar esas
  (con `npc.onlyAttack`). Integración: GE9.
- 2026-12-18 — Gabi — Zonas de los golpes, de nuevo (rama `LG15-zonas`): rojo más puro y fuerte (`ZONE_RED` 1, 0.08, 0.05;
  `ZONE_POWER` 0.34 / 0.8 / 1.2) y en **volumen**, difuminado, sin bordes ni líneas. Lanzas (estocada y carga): un huevo alargado que
  flota a la altura del golpe; barrido: una porción de disco abombado; koloss: paredes desde el piso (aplastón) y, en el golpe al piso,
  dos cilindros: la explosión alrededor y los puños, adelante, más alto y más fuerte. La lógica (altura del golpe, esquivar saltando o
  por abajo, el doble en los puños) es de Lucho: **GL16**. Sin `npm run check` (pedido de Gabi). (Aprobado por Gabi el 2026-12-18:
  "me re gusta".)
