# Mistvorn (web: Vite + three.js)

Responder en español rioplatense. Equipo: Lucho, Fabri y Gabi.

## Antes de trabajar

- Leer `docs/SISTEMA_DE_TRABAJO.md` (tareas, ramas, aprobación, merge) y, para el tema de la tarea, la sección que
  corresponda de `docs/PLANIFICACION_DESARROLLO.md` (producto y prioridades). Mandan sobre cualquier otra cosa.
- El agente del proyecto es `.claude/agents/mistvorn.md` (sesión por defecto vía `.claude/settings.json`).

## Tareas

- Viven en `docs/tareas/<id>.md`; se manejan con la skill `tarea` (`.claude/skills/tarea/SKILL.md`).
- **Ids (desde el 2026-12-07):** la letra de quien la crea, más la del dueño si es otro, más un número. Para uno mismo
  `L7`, `F21`, `G20`; Lucho para Fabri `LF1`, Gabi para Lucho `GL1`, etc.; integración `LE1`/`FE1`/`GE1`. Cada prefijo
  es una serie aparte (el siguiente número de **ese** prefijo) y solo la llena quien la crea, así nadie choca. El dueño
  es el campo `dueño:`. Las viejas (L1-L39, F1-F20, G1-G19) no se renumeran. Detalle en `docs/SISTEMA_DE_TRABAJO.md`.

## Repo y ramas

- Único repo: `misvorn/mistvorn-game` (remoto `origin`).
- `develop`: rama de integración, solo la web. Cada tarea sale de `develop` en su propia rama y vuelve a `develop`.
- `godot`: el juego en Godot, congelado como referencia. No se mergea ni se modifica. Se lee desde un worktree al
  lado: `git worktree add ../mistborn-godot godot` (ahí están `assets/meshy`, `scripts/progression/skill_tree.gd`,
  `HeroClips.SKILLS`, `scripts/fx/telegraph.gd` y los documentos viejos).
- No commitear ni pushear fuera del flujo de tareas, y nunca `textures.rar`.

## Comandos

- `npm run dev`: servidor en http://localhost:5173.
- `npm run check -- <nombres>`: build y solo esos chequeos (`--lista` los muestra). Antes de mergear una tarea, los de
  lo implementado y lo que afecta (tabla en `docs/SISTEMA_DE_TRABAJO.md`). `npm run check` sin nombres corre todos:
  solo en integraciones y al cerrar un hito personal.
- Chequeos sueltos: `npm run <move|metals|coins|steel|jump|rooms|houses|...>` (ver `package.json`).
- `node tools/bake-clips.mjs ../mistborn-godot/assets/meshy`: hornea los clips reales de Meshy en
  `src/character/clips.json`.

## Parámetros de la URL

- `?sala=<id>`: abre una sala de práctica (también desde Escape → Salas de práctica). Las salas de Fabri son fijas;
  las que crea una tarea para probar se borran al mergearla.
- `?sala=metal-acero&poder=min|max` (F35: hierro, peltre, estano, cinc, laton, cobre, bronce) y `?sala=build-sigilo&poder=min|max` (F36: dano, area,
  apoyo, titiritera, movilidad, tanque, cazadora; nivel 40 o 100): niveles con estaciones y objetivos (`src/levels`; Escape → Salas). 6 y 7 cambian
  de estación, 8 reinicia, 9 mínimo/máximo, 0 pliega la ficha. Chequeo: `npm run check -- niveles`.
- `?probar=peltre[,hierro…]`: sube de nivel, aprende todas las habilidades de esos metales y pone las activas en las
  ranuras (1-5, R, F, Z, X, C). Para probar a mano una tarea de habilidades.
- `?estado=domado` (con `?soldados`): le pone ese estado al primer soldado 10 minutos (L29: enardecido, aplacado,
  desalentado, huyendo, domado, perdido, desarmado, rendido). Con `?debug`, `game.poner('domado')` al más cerca.
- `?hostiles` (con `?soldados`): los soldados pelean sin que los provoques (FL4, para encuentros).
- `?alomanticos=violento,lanzamonedas` (o `=todos`): alománticos enemigos a ~20 m adelante (L30). Tipos: violento,
  lanzamonedas, atraedor, ojo, humeador, buscador, nacido, aplacador, encendedor.
- `?koloss=N` (con `&tamano=1.5..3`, el alto en m; al azar si no): koloss (enemigo pesado, L51; los de 3 m son más viejos, fuertes y lentos) a ~16 m adelante; persiguen y pegan sin provocarlos. El panel º (pestaña Enemigos)
  crea cualquier enemigo siempre cerca tuyo.
- `?encuentro`: el encuentro de referencia de H2 (L52): arena al este de la plaza (altura, cobertura, anclas) y cuatro oleadas
  (soldados, lanzamonedas, koloss). Empieza al entrar a la arena; Y lo reinicia; te podés morir. Con `?dificultad=`.
- `?silencio`: sin sonido ambiente (L67: viento, forja, campana y zumbido de Kredik, procedurales).
- `?dificultad=facil|medio|dificil`: la de los enemigos que piden `?soldados`, `?alomanticos` y `?koloss` (medio si no); el panel º la elige
  para los que crea (L51).
- Con `?test` y `?soldados`, `?alomanticos` o `?koloss` (sin `?en`), arrancás en el lado este de la plaza (40, 62), despejado.
- `?en=x,z`: arranca en ese punto del mundo. `?debug`: expone `window.game`.
- `?sonidos`: panel para elegir la grabación de cada sonido de moneda y del puño (▶ la escucha sola, "usar" la guarda en
  `localStorage`) y escuchar los sonidos del juego (monedas, puño, empujar, tirar, la alarma, el Escopetazo, las notas de cada metal) (F12, LF9).
- Sin parámetros, Luthadel arranca limpia: sin soldados ni nada de prueba (L56). El panel P de pruebas sale solo con
  `?test` o `?debug`.
- `?test`: muestra los elementos de prueba. Con `?test`, `?capture` o `?sala` la progresión no se guarda ni bloquea
  metales; `?progreso` la usa igual (para probarla). `?capture`: lo mismo, más `?cam=` y `?demo=` para los chequeos.

## Código

- `src/`: `allomancy/` (metales, monedas, empujar y tirar), `character/` (jugador, monigote, clips), `physics/`,
  `world/` (Luthadel, edificios, salas), `ui/`.
- Los personajes son monigotes con animación procedural más clips reales horneados desde Godot.
- `tools/`: chequeos (`*-check.mjs`), herramientas de Blender (`tools/blender`), ActionForge y koloss.
