---
id: FL8
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [F35, F36, FL7]
---
## Qué hay que hacer
Revisar lo que toqué de tu código para los niveles de F35 y F36, y decidir tres cosas que encontré jugándolos.

**Cambios chicos (todos agregan, ninguno cambia lo que ya andaba salvo el primero):**
- `steel-iron.js` y `main.js` (`powerOf`): el nivel del Empuje y del Tirón ahora sube la masa que movés (70 kg a nivel 1, unos 270 a
  nivel 5). El texto de la habilidad ya lo decía, pero no pasaba.
- `guard.js`: `route` opcional (puntos de ronda; uno solo es un puesto fijo).
- `crowd.js`: si sacabas del mundo a un soldado que peleaba (limpiar, reiniciar una estación o el encuentro), los que venían después se
  quedaban esperando turno para siempre. Ahora el que ya no está no cuenta.
- `tin-skills.js`: la Lectura ya no marca como ataque la guardia ni el paso atrás del soldado.
- `melee.js`: el evento del golpe dice si entró por la espalda (`behind`).
- `*-skills.js`: `reset()`, apaga todo lo que quedó activo (lo usa el nivel al reiniciar).
- `slots.js`: `resetCooldowns()`. `progression.js`: `refresh()`.

**Para decidir:**
- Violento y Nacido de cerca: con peltre avivado pegan 20 de daño cada medio segundo a dificultad media; quieta te matan en 3 s. En las
  builds los puse en fácil (menos en "Un violento"). ¿Se baja el ritmo o queda así?
- El lanzamonedas salta con acero por encima de las casas y se puede ir sin límite (lo encontré a 9 km). En los niveles vuelve a su
  lugar; en Luthadel puede pasar lo mismo.
- El texto de Empuje y Tirón promete "+X % de fuerza" por nivel y eso no está hecho: se hace o se saca del texto.

## Cuándo está hecha
Lucho revisó los cambios y respondió las tres decisiones.

## Notas
- 2026-12-10 — Fabri — creada al terminar F35 y F36.
- 2026-12-11 — Fabri — F35 y F36 ya están en `develop`.
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Lucho): aprobar los cambios chicos y, en las tres decisiones:
  1. **Violento y Nacido de cerca:** bajar el ritmo, no el daño (que pegue fuerte pero deje leer y responder: exigente y justo). Un golpe cada
     ~0,9 s en medio y el ritmo de hoy en difícil.
  2. **Lanzamonedas que se va:** ponerle un límite desde donde apareció (unos 60 m) y que vuelva; hoy `allomancer.js` no tiene ninguno.
  3. **"+X % de fuerza":** sacarlo del texto de Empuje y Tirón. Comprobado en `steel-iron.js`: lo que sube con el nivel es la masa que movés, la
     fuerza no. Sumar fuerza cambiaría los saltos y habría que rehacer las distancias.
