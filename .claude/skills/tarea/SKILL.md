---
name: tarea
description: Empezar, terminar o consultar tareas del equipo (Lucho, Fabri, Gabi) con su rama de git desde develop. Usar cuando alguien dice "empiezo la L3", "arranco la F2", "terminé", "cerrá la tarea", "qué sigo", "cómo vamos", "creale una tarea a Gabi", "anotá en la G4" o "proponé el backlog". Crea la rama, la mergea a develop con los chequeos en verde, borra la rama y deja todo anotado en docs/tareas/.
---

# Tareas

Las reglas completas están en `docs/SISTEMA_DE_TRABAJO.md`; esto es el procedimiento. Si algo choca, manda ese
documento.

## Quién sos

Sale de `git config user.name`:

| user.name | Persona | Letra |
|---|---|---|
| Luciano Galvarini | Lucho | L |
| FabriOrtiz40 | Fabri | F |
| Gabi | Gabi | G |

Si el nombre no está en la tabla, preguntar quién es antes de seguir.

## Ids (cambio del 2026-12-07, aprobado por los tres)

El id es **la letra de quien la crea**, más **la letra del dueño si es otro**, más un número:

- para uno mismo: `L7`, `F21`, `G20`;
- para otro: `LF1` (Lucho para Fabri), `LG1`, `FL1`, `FG1`, `GL1` (Gabi para Lucho), `GF1`;
- integración (dueño `equipo`): `LE1`, `FE1`, `GE1` (la letra de quien la crea, más E).

Cada prefijo es su propia serie y solo la llena quien la crea: así dos personas creando tareas en su máquina a la vez
no chocan. El dueño sale del campo `dueño:`, nunca del prefijo. Las tareas anteriores al cambio quedan como están
(L1-L39, F1-F20, G1-G19). Detalle: "Ids de las tareas" en `docs/SISTEMA_DE_TRABAJO.md`.

## Archivos de tarea

Un archivo por tarea: `docs/tareas/<id>.md`. El número es el siguiente libre de **ese prefijo exacto**: el mayor
`n` de `docs/tareas/<prefijo><n>.md` más uno (para `L`, solo los `L<n>.md`: `LF`, `LG` y `LE` son series aparte).
Nunca reutilizar uno.

```
---
id: L7
dueño: Lucho
tipo: lógica | gesto | vfx | integración | otra
habilidad: steel_push        # opcional, el skill_id
prioridad: alta | media | baja
estado: no hecho             # individuales: no hecho | hecho. Integración: sin hacer | hecho | testeado
relacionadas: [F3, G5]
---
## Qué hay que hacer
## Cuándo está hecha
## Notas
- 2026-12-05 — Lucho — texto de la nota
```

No agregar campos al frontmatter ni estados nuevos (no hay "en curso" ni "bloqueada": eso va en Notas).

## empezar <id>

1. `git status --porcelain`. Si hay algo, **frenar** y mostrar la lista: con `git add .` se colaría en la tarea.
   Preguntar qué hacer (commitearlo aparte, descartarlo o dejarlo); no decidir solo.
2. `git checkout develop` y `git pull --ff-only origin develop`.
3. Leer `docs/tareas/<id>.md` (si no existe, ofrecer crearla con el formato de arriba) y sus relacionadas. Avisar si
   alguna relacionada dice que ya dejó algo listo para esta.
4. `git checkout -b <id>-<dos-o-tres-palabras>` (el nombre de la tarea es su id más una descripción corta, ej.
   `L7-steel-push`).
   Si la tarea necesita mirar Godot y no existe `../mistborn-godot`, crearlo: `git worktree add ../mistborn-godot godot`.
5. Trabajar. Si la prueba es compleja, crear una sala temporal (`src/world/rooms.js`) y anotarlo en Notas para
   borrarla al cerrar. Si alcanza con Luthadel o una sala fija, no crear sala.

## terminar

Solo con la aprobación del dueño de la tarea, que la probó a mano. Si no lo dijo, preguntar.

1. Borrar la sala temporal si la tarea creó una.
2. Marcar la tarea `estado: hecho` y agregar una nota con lo que se hizo.
3. `git add .` y commit (conventional commits, en español; el id en el asunto, ej. `feat(alomancia): L7 empuje de acero`).
4. `git fetch origin` y `git merge origin/develop`. Conflictos: resolver lo obvio; si toca trabajo de otro y no está
   claro qué lado va, preguntar. Si el merge cambió algo, pedirle al dueño que pruebe de nuevo.
5. `npm run check -- <nombres>` con los chequeos de lo que la tarea implementó y de lo que afecta directamente (tabla
   "Qué chequeos correr" en `docs/SISTEMA_DE_TRABAJO.md`). El completo (`npm run check`), solo en una integración o al
   cerrar un hito personal. Correrlo una vez, no en cada paso. Si falla algo, **no mergear**: decir qué falló y
   arreglarlo dentro de la tarea.
6. `git push -u origin <rama>`, `git checkout develop`, `git merge --ff-only <rama>` (si no avanza rápido, volver al
   paso 4) y `git push origin develop`.
7. Avisos en las tareas relacionadas (otro commit en develop, mismo mensaje con `docs:`): en cada una, una nota
   "mi parte (<id>) ya está en develop". No cambiar su estado ni su contenido.
8. Si la tarea tiene `habilidad:`, mirar en `docs/habilidades/<skill_id>.md` si con esta quedan resueltas las tres
   partes: lógica (L), gesto (F) y VFX (G). Una parte está resuelta si su tarea está `hecho`, o si el registro dice
   explícitamente que reutiliza otra habilidad o que no aplica (acordado por su dueño). Si están las tres, crear la
   integración `<letra propia>E<n>` (ej. `LE1`) con `estado: sin hacer`, `dueño: equipo`, las tareas en `relacionadas` y, en Notas, cómo se
   resolvió cada parte. No inventar tareas para partes que no aplican.
9. `git branch -d <rama>` y `git push origin --delete <rama>`.
10. Verificar con `git log origin/develop -1` y `git ls-remote --heads origin` antes de decir que quedó.

Nunca force push, nunca reescribir historia, nunca mergear con chequeos en rojo.

## Integración (E)

Se hacen en sesiones de los tres; la resuelve quien comparte pantalla, con el mismo flujo. Al mergearla queda
`hecho`. Cuando los tres la jugaron y la aprueban, pasa a `testeado` (commit `docs:` directo en develop). Si después
falla, vuelve a `sin hacer` con una nota.

## qué sigo / estado

`git pull --ff-only origin develop` y leer `docs/tareas/`. Mostrar:
- las tareas `no hecho` de la persona (por su `dueño:`, con cualquier prefijo: `F`, `LF`, `GF`...), ordenadas por prioridad, con una recomendación y por qué;
- lo que otros ya le dejaron listo (notas recientes en sus tareas);
- integraciones `sin hacer` o `hecho` esperando sesión del equipo.

Recomendar: primero la tarea de la rama actual si es de esa persona; después por prioridad; a igual prioridad, la
que desbloquea a otro y, si no, el número más bajo. Criterios finos: `.claude/agents/mistvorn.md` (sección 3).

"cómo vamos" sin persona: lo mismo para los tres, en una tabla corta.

## crear para <persona>

"La propia" es la tarea de la rama actual; si no se está en una rama de tarea, preguntar para cuál es. Preguntar
prioridad y qué hace falta si no se dijo. Crear `docs/tareas/<letra propia><letra de la persona><n>.md` (ej. Lucho
para Gabi: `LG3`) con dueño esa persona, enlazarla en
`relacionadas` de ambas y anotar en la propia "pedí <id> a <persona>". No bloquea: la tarea propia sigue con un placeholder. Si se está dentro de una rama de
tarea, el archivo entra con ella; si no, commit `docs:` directo en develop y push.

## nota <id> <texto>

Agregar `- <fecha> — <persona> — <texto>` al final de Notas. Mismo criterio de commit que crear.

## proponer backlog

Comparar la rama `godot` (worktree `../mistborn-godot`) con la web y con `docs/PLANIFICACION_DESARROLLO.md`, y
proponer tareas en una lista (id tentativo, dueño, tipo, prioridad, una línea de qué). **No crear archivos hasta
que los tres aprueben**; después crear solo las aprobadas.
