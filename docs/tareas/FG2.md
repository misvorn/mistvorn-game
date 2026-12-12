---
id: FG2
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [FL4, F28, F30, LG2]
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
- [ ] 2. Estela de la estocada (thrust, lunge) y del barrido (sweep) en la fase activa.
- [ ] 3. Lanza contra tu guardia o contra metal: chispas (revisar el chispazo de LG5 que ya está).
- [ ] 4. Golpe que entra: polvo y destello (revisar lo de LG5 y el borde de pantalla de G24).
- [ ] 5. Esquiva perfecta (`attack:dodge` con `perfect`).
- [ ] 6. Herramienta: anotar lo elegido y por qué.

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
