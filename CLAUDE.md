# Mistvorn (web: Vite + three.js)

Responder en español rioplatense. Equipo: Lucho, Fabri y Gabi.

## Antes de trabajar

- `docs/SISTEMA_DE_TRABAJO.md` (tareas, ramas, aprobación, merge) y `docs/PLANIFICACION_DESARROLLO.md` (producto y
  prioridades) mandan sobre cualquier otra cosa. Leer la sección del tema, no enteros.
- El agente del proyecto es `.claude/agents/mistvorn.md` (sesión por defecto vía `.claude/settings.json`).

## Tareas

- Viven en `docs/tareas/<id>.md`; se manejan con la skill `tarea` (`.claude/skills/tarea/SKILL.md`).
- **Ids (desde el 2026-12-07):** la letra de quien la crea, más la del dueño si es otro, más un número. Para uno mismo
  `L7`, `F21`, `G20`; Lucho para Fabri `LF1`, Gabi para Lucho `GL1`, etc.; integración `LE1`/`FE1`/`GE1`. Cada prefijo
  es una serie aparte (el siguiente número de **ese** prefijo) y solo la llena quien la crea, así nadie choca. El dueño
  es el campo `dueño:`. Las viejas (L1-L39, F1-F20, G1-G19) no se renumeran. Detalle en `docs/SISTEMA_DE_TRABAJO.md`.

## Repo y ramas

- Único repo: `misvorn/mistvorn-game`. Buscar el remoto por su URL (`git remote -v`): en algunas PC `origin` es el viejo.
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

Lista completa: `docs/PARAMETROS_URL.md`. Los de siempre: `?test` (elementos de prueba, no guarda), `?debug` (`window.game`), `?sala=metal-acero&poder=min|max`,
`?probar=peltre`, `?soldados=3&hostiles`, `?en=x,z`.

## Decisiones de juego y de lore

- **Metales activos:** acero, hierro, estaño, peltre, cinc, latón, cobre y bronce; **42 habilidades**. Atium pausado.
- **Bruma solo de noche**, con horario, blanca y gris como en los libros. Ceniza siempre.
- **Primer loop:** los desafíos por metal, que enseñan a jugar. Dificultad como Celeste: exigente, justa y con reintento instantáneo.
- **Monedas:** unas 100 en toda la historia; las salas de prueba pueden dar más. El apuntado queda como lo dejó L88. No hay salto de acero (L44).
- **Alt** alterna agachado: un toque y otro para volver.
- **Luthadel:** 8 puertas con nombre de metal; Kredik Shaw sin murallas; Terris cerrada por ahora. Es "Hasting", sin s. Plano y fuentes: `docs/mundo/`.
- **Historia propia** en el mundo de la era 1, parecida al libro sin calcarlo: `docs/HISTORIA.md`.

## Subagentes

Se trabaja directo. Un subagente, solo de lectura, únicamente si la persona lo pide o si hay que leer 4 archivos o más. Esta regla manda sobre cualquier configuración
personal que diga de delegar (por ejemplo, la de Gentle AI).

## Código

- `src/`: `allomancy/` (metales, monedas, empujar y tirar), `character/` (jugador, monigote, clips), `physics/`,
  `world/` (Luthadel, edificios, salas), `ui/`.
- Los personajes son monigotes con animación procedural más clips reales horneados desde Godot.
- `tools/`: chequeos (`*-check.mjs`), herramientas de Blender (`tools/blender`), ActionForge y koloss.
