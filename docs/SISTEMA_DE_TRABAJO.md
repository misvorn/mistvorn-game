# Sistema de trabajo colaborativo (Lucho, Fabri, Gabi)

**Estado (2026-12-05): acordado por los tres; fase 0 en curso.** El avance de L1–L5 está en `docs/tareas/` y la
skill `tarea` (`.claude/skills/tarea/SKILL.md`) es el procedimiento de cada tarea.

**Ramas (cambio del 2026-12-05, al empezar L1):** la rama de integración pasó a ser `develop`, con el código de
la web. El juego en Godot vive en la rama `godot` (copia del `develop` anterior, congelada). `web-migration` y
`gabi/g31-generador-habilidades` se borraron. Quien tenga un clon viejo: `git fetch --prune` y
`git checkout -B develop origin/develop`, sin cambios sin commitear (el `develop` remoto se reescribió).
`reset --hard`, forzar un push, `branch -D` y `clean -f` están bloqueados para el agente en `.claude/settings.json` (F41).

## Contexto: cómo se llegó acá

- Lucho hizo una entrevista con Claude para diseñar cómo trabajar los tres en paralelo con agentes. Fabri y Gabi la
  siguieron en vivo por Discord; las respuestas son del equipo.
- Antes, la migración avanzaba con el "plan W" (W1–W27b en `docs/migracion-web.md`). **El plan W queda descartado.**
  Lo construido con él (Luthadel, mercado, foso, taller, mansión Venture, aldea del sur, salas de práctica de Fabri)
  se queda; lo que se descarta es la numeración y el documento como guía.
- El único repo es `misvorn/mistvorn-game` (remoto `origin`). `gaybi07/mistborn` ya no importa.
- `develop` es la rama de integración. `godot` es el juego en Godot: queda congelado como referencia, no se
  mergea. Tiene 13 commits que `develop` no tiene (generador G31–G32, tareas F1–F7 viejas, feruquimia,
  anim_room, gestos de zinc y latón, campo, carretas, aldea, ceniza, 51 personajes rigify, props, animales): se
  consultan ahí cuando haga falta migrar algo.
- Las skills y documentos viejos (`tarea`, `docs/TAREAS.md`, `docs/REGISTRO.md`) apuntan a la rama de Godot y al plan
  anterior: **no usarlos**; se reemplazan en la fase 0.

## Decisiones

| # | Tema | Decisión |
|---|---|---|
| 1 | Repo | Solo `misvorn/mistvorn-game`; todo se integra en `develop`. |
| 2 | godot | Congelado. Se lee desde un worktree al lado: `git worktree add ../mistborn-godot godot`. |
| 3 | Plan W | Descartado. |
| 4 | Numeración | Arranca de nuevo: L1 (Lucho), F1 (Fabri), G1 (Gabi). Desde el 2026-12-07 el id dice quién la crea y para quién: `L7` (Lucho para sí), `LF1` (Lucho para Fabri), `GL1` (Gabi para Lucho); ver "Ids de las tareas". |
| 5 | Identidad | Sale de `git config user.name`: "Luciano Galvarini" es L, "FabriOrtiz40" es F, "Gabi" es G. |
| 6 | Tareas | Un archivo por tarea. Si mi tarea necesita algo de otro, se le crea una tarea a esa persona. |
| 7 | Dependencias | No bloquean. Cada parte se hace por su cuenta; al mergear, el agente anota en la tarea del otro "mi parte ya está". |
| 8 | Estados | Tareas individuales: `no hecho` / `hecho`. Integración: `sin hacer` / `hecho` (mergeada) / `testeado` (los tres la jugaron y la aprueban). |
| 9 | Prioridad | Cada tarea tiene prioridad alta, media o baja. El agente sugiere la próxima; cada uno elige. |
| 10 | Rama | Se crea desde `develop` con el nombre de la tarea (ej. `L7-steel-push`). |
| 11 | Arranque | El agente hace pull de `develop`. Si hay archivos modificados sin commitear, frena y pregunta. |
| 12 | Push | Solo al final, con la tarea aprobada. |
| 13 | Aprobación | El dueño de la tarea, probándola a mano. |
| 14 | Commit | `git add .` (lo que tocó el agente es parte de la tarea), con un `.gitignore` que deja afuera lo regenerado. |
| 15 | Chequeos | Antes de mergear una tarea pasan los chequeos de lo que se implementó y de lo que afecta directamente (`npm run check -- <nombres>`; ver la tabla de abajo). El `npm run check` completo, solo en las integraciones y al cerrar un hito personal. Sin Action en GitHub. (Cambiada el 2026-12-07 con el acuerdo de los tres: el completo tardaba demasiado en cada tarea.) |
| 16 | Conflictos | El agente trae `develop` a la rama y resuelve lo obvio; si toca trabajo de otro y no está claro qué lado va, pregunta. Si cambió algo, se vuelve a probar. |
| 17 | Merge | Directo a `develop`, sin PR. Después se borra la rama local y la remota. |
| 18 | Habilidades | Cada poder se reparte en lógica (L, Lucho), gesto (F, Fabri) y VFX (G, Gabi). Un archivo por habilidad en el registro. |
| 19 | Contratos | Tablas por `skill_id` más eventos `cast:start`, `cast:hit`, `cast:end`, `impact`. Si falta una entrada, placeholder (postura neutra, destello genérico). |
| 20 | Integración | Cuando se mergea la tercera parte de un poder, el agente crea sola la tarea de integración. Es del equipo: se resuelve en sesiones de los tres, la hace el que comparte pantalla. |
| 21 | Salas de prueba | Una tarea crea sala solo si la prueba es compleja (si alcanza con Luthadel o algo ya hecho, no). La sala se borra al mergear. Igual para integración. Las salas de práctica de Fabri (`?sala=`) quedan como salas fijas; más adelante se harán más salas fijas. |
| 22 | Limpieza | Se borra de `develop` todo lo de Godot y lo que la web no usa (assets, scripts, addons, escenas, docs viejos). Para ver Godot, la rama `godot`. |
| 23 | Estructura | `web/` pasa a la raíz del repo. |
| 24 | Skill | Se rehacen las skills: una sola, `tarea`, con acciones. El backlog inicial lo propone el agente y lo aprueban los tres. |

## Arquitectura propuesta

```
mistvorn-game/            (develop; lo que hoy es web/ pasa a la raíz)
  src/  allomancy/ character/ physics/ ui/ world/ ...
  tools/                  chequeos (npm run check), bake-clips.mjs
  docs/tareas/            L1.md, F1.md, G1.md, LF1.md, GL1.md, LE1.md ...
  docs/habilidades/       <skill_id>.md (48 habilidades de 8 metales + 6 de atium)
  .claude/skills/tarea/   la skill nueva
  CLAUDE.md  .gitignore  .gitattributes
../mistborn-godot/        worktree de godot (solo lectura)
```

- **Contratos.** La lógica emite eventos con el `skill_id`. El gesto es una tabla `skill_id → clip, tramo, cuadro
  del golpe`. Los VFX son una tabla `skill_id → efecto por evento`. Nombres de archivo a definir al implementar.
- **Clips.** `bake-clips.mjs` solo depende de `assets/meshy`; después de la limpieza se hornea desde el worktree:
  `node tools/bake-clips.mjs ../mistborn-godot/assets/meshy`. El `clips.json` queda commiteado.
- **.gitignore.** Lo que se regenera (`project.godot`, `.import`, `~*.dll`, `.uid` sueltos, `.godot/`; casi todo
  desaparece al borrar Godot). `.gitattributes` fija los fines de línea de `package-lock.json`.

## Flujo de Git de una tarea

1. Pull de `develop`. Si hay archivos sueltos, frenar y preguntar.
2. Crear la rama con el nombre de la tarea.
3. El agente implementa. Si la prueba es compleja, crea una sala temporal.
4. El dueño prueba a mano.
5. Aprobada: se borra la sala temporal, `git add .`, commit.
6. Traer `develop` a la rama y resolver conflictos (si cambió algo, volver a probar).
7. Tienen que pasar los chequeos de la tarea: `npm run check -- <nombres>` (lo implementado y lo que afecta
   directamente). En una integración o al cerrar un hito personal, `npm run check` completo.

### Qué chequeos correr

`npm run check -- --lista` muestra los nombres. Si la tarea toca:

| Lo tocado | Chequeos |
|---|---|
| Movimiento, controlador, cámara | `move jump salto feel agile route roofs` |
| Personaje, monigote, clips | `anim skin` |
| Metales, monedas, empujar y tirar, sentidos | `metals coins steel senses mira` |
| Física, estructuras, destrucción | `estructuras pieces brecha` |
| Ciudad, casas, edificios, terreno | `suelo city houses buildings wall kredik gaps` |
| Salas de práctica, niveles de metales y builds | `rooms niveles desafios modo-desafios` |
| El arranque y la pantalla sin WebGPU | `webgpu rooms` |
| Red | `red` |
| Progresión, árbol, ranuras, teclas de poderes | `progreso steel coins` |
| Render, calidad, rendimiento | `screens perf costos` |

Una tarea que crea un chequeo nuevo lo suma a `tools/check.mjs` y a esta tabla.
8. Push de la rama, merge a `develop`, push.
9. Actualizar tareas: marcarla hecha, anotar en las relacionadas, crear la de integración si ya están las tres partes.
10. Borrar la rama local y la remota.

## Ids de las tareas (cambio del 2026-12-07, aprobado por los tres)

El id dice **quién la creó** y, si es para otro, **para quién es**, más un número:

| Quién la crea | Para quién | Id | Ejemplo |
|---|---|---|---|
| Lucho | Lucho | `L<n>` | L39 |
| Lucho | Fabri | `LF<n>` | LF1 |
| Lucho | Gabi | `LG<n>` | LG1 |
| Fabri | Fabri | `F<n>` | F21 |
| Fabri | Lucho | `FL<n>` | FL1 |
| Fabri | Gabi | `FG<n>` | FG1 |
| Gabi | Gabi | `G<n>` | G20 |
| Gabi | Lucho | `GL<n>` | GL1 |
| Gabi | Fabri | `GF<n>` | GF1 |
| cualquiera | equipo (integración) | `LE<n>`, `FE<n>`, `GE<n>` | LE1 |

- Cada prefijo es una serie aparte con su propia cuenta (`L` y `LF` no comparten números) y **solo la llena quien la
  crea**: dos personas creando tareas a la vez, cada una en su máquina, nunca chocan.
- El número es el siguiente libre de **ese prefijo exacto**: el mayor `n` de los archivos `docs/tareas/<prefijo><n>.md`
  más uno (para `L`, contar solo `L<n>.md`, no `LF`/`LG`/`LE`). Nunca reutilizar uno.
- El dueño es el del campo `dueño:`, no el prefijo: las tareas de Fabri pueden ser `F`, `LF` o `GF`. Para listar las
  tareas de alguien (qué sigo, cómo vamos) se filtra por `dueño:`.
- La rama lleva el id igual: `LF3-gesto-golpe`.
- Las tareas creadas antes de este cambio quedan con su id (L1-L39, F1-F20, G1-G19, aunque F13-F20 y G12-G19 las
  haya creado Lucho). No se renumeran.

## Formato de una tarea

```
---
id: L7
dueño: Lucho
tipo: lógica | gesto | vfx | integración | otra
habilidad: steel_push        # opcional
prioridad: alta
estado: no hecho             # integración: sin hacer | hecho | testeado
relacionadas: [F3, G5]
---
## Qué hay que hacer
## Cuándo está hecha
## Notas    (fecha — quién — qué)
```

Las tareas de integración las crea quien mergea la tercera parte, con su letra y E: `LE<n>`, `FE<n>` o `GE<n>` (ver "Ids de las tareas").

## Registro de habilidades

`docs/habilidades/<skill_id>.md`, uno por habilidad, sembrado por el agente leyendo godot:
- metal y nivel de desbloqueo (`scripts/progression/skill_tree.gd`, niveles 1, 4, 8, 12, 16, 20);
- constantes de `skill_tree.gd`;
- gesto que tenía en Godot (`HeroClips.SKILLS`: clip, desde, hasta, golpe);
- telegrafiado (`scripts/fx/telegraph.gd`) y efectos (`scripts/fx/air_fx.gd`);
- tareas L, F, G y E con su estado.

## Skill `tarea` (acciones)

| Acción | Qué hace |
|---|---|
| `empezar <id>` | Pasos 1 y 2 del flujo. |
| `terminar` | Pasos 5 a 10 del flujo. |
| `qué sigo` / `estado` | Tareas del usuario por prioridad, más lo que otros ya le dejaron listo. |
| `crear para <persona>` | Crea la tarea del otro y la enlaza con la propia. |
| `proponer backlog` | Compara godot con la web y propone tareas; los tres aprueban. |
| `nota` | Agrega una nota a una tarea. |

## Plan por fases

**Fase 0: puesta en marcha.** Toca casi todo el repo: hacerla sin otras ramas abiertas. Va a mano siguiendo el
flujo, porque la skill todavía no existe.
- **L1:** borrar Godot y lo que la web no usa; `.gitignore` y `.gitattributes`.
- **L2:** mover `web/` a la raíz; CLAUDE.md nuevo (reemplaza al actual, que habla de Godot); worktree de godot.
- **L3:** skill `tarea` (reemplaza la vieja, que apunta a godot).
- **L4:** sembrar el registro de habilidades.
- **L5:** proponer el backlog para que lo aprueben los tres.

Las ids dicen L porque el plan las asignó a Lucho; si la toma otro, renumerar con su letra.

**Fase 1.** Los otros dos hacen pull, revisan el backlog y arrancan su primera tarea.

**Fase 2.** Primeras sesiones de equipo para las tareas de integración.

## Pendiente de decidir antes de L1

- **Herramientas de Blender.** `.claude/skills/blender-*` y `tools/blender/` no son de la web, pero Gabi puede
  usarlas para modelos. ¿Se quedan?
- ~~**Prefijo de las tareas de integración** (E propuesto).~~ Decidido el 2026-12-07: `LE`, `FE`, `GE` (quien la crea más E).

## Riesgos

- Borrar Godot no achica el historial: el clon sigue pesando unos 500 MB, salvo reescribir la historia (no
  recomendado).
- Sin push hasta aprobar: si se rompe la máquina, se pierde la tarea en curso.
- Sin revisión de otra persona: solo mira el dueño; los chequeos son la única red.
- Datos de godot con huecos: la tabla de pedidos cita `bronze_disrupt` y `bronze_track`, que no existen; faltan
  gestos para brass_peace, cobre ×3, bronce ×3 y atium ×2; las claves de gestos no coinciden con los `skill_id`, así
  que el registro tiene que mapearlas.
- Las F1–F7 viejas de godot chocan de nombre con las nuevas; solo confunde al leer godot.
- `gh` no está instalado en la máquina de Lucho; sin PR no hace falta.
