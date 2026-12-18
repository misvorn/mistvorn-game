---
id: GF8
dueño: Fabri
tipo: revisión
prioridad: baja
estado: no hecho
relacionadas: [FG10]
---
## Qué hay que hacer
Revisar un cambio chico que Gabi hizo en el polvo del personaje (`src/character/dust.js`) con FG10: al frenar o cambiar de dirección corriendo,
el polvo se abría en un círculo entero alrededor de los pies y a Gabi no le gustaba. Ahora sale en abanico (±40°) hacia donde venías corriendo
(`spawn(..., dir)`, `prevDir`). El polvo al aterrizar no cambió.

## Cuándo está hecha
Fabri lo probó (correr, frenar, girar de golpe) y lo deja así o ajusta el abanico.

## Notas
- 2026-12-18 — Gabi — Creada al cerrar FG10.
