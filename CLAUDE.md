# Mistvorn (web: Vite + three.js)

Responder en español rioplatense. Equipo: Lucho, Fabri y Gabi.

## Antes de trabajar

- Leer `docs/SISTEMA_DE_TRABAJO.md` (tareas, ramas, aprobación, merge) y, para el tema de la tarea, la sección que
  corresponda de `docs/PLANIFICACION_DESARROLLO.md` (producto y prioridades). Mandan sobre cualquier otra cosa.
- El agente del proyecto es `.claude/agents/mistvorn.md` (sesión por defecto vía `.claude/settings.json`).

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
- `?en=x,z`: arranca en ese punto del mundo. `?debug`: expone `window.game`.
- `?test`: muestra los elementos de prueba. Con `?test`, `?capture` o `?sala` la progresión no se guarda ni bloquea
  metales; `?progreso` la usa igual (para probarla). `?capture`: lo mismo, más `?cam=` y `?demo=` para los chequeos.

## Código

- `src/`: `allomancy/` (metales, monedas, empujar y tirar), `character/` (jugador, monigote, clips), `physics/`,
  `world/` (Luthadel, edificios, salas), `ui/`.
- Los personajes son monigotes con animación procedural más clips reales horneados desde Godot.
- `tools/`: chequeos (`*-check.mjs`), herramientas de Blender (`tools/blender`), ActionForge y koloss.
