---
id: GF9
dueño: Fabri
tipo: revisión
prioridad: baja
estado: no hecho
relacionadas: [LG15, F35, FE1]
---
## Qué hay que hacer
Revisar dos cambios de Gabi en cosas tuyas, con LG15:
- **El cartel de las salas** (`src/ui/level-card.js`, F35): ahora las salas tienen minimapa arriba a la derecha, así que el cartel bajó debajo
  (`top: 262px`, alto `100vh - 425px`; con el zoom de pantallas bajas, `top: 305px`). En 720 px de alto se corta un poco la explicación; los
  objetivos y las teclas quedan enteros.
- **La vista de los guardias en el piso** (`src/character/guard.js` `createVisionCone`, FE1): el abanico con bordes y líneas pasó a un disco
  con shader que se difumina hacia el alcance, los costados y la espalda; donde te ve agachada, un brillo apenas. Mismo alcance y ángulos (`GUARD`).
  `tint()` sigue funcionando (cambia `material.color`). No sale en la foto del minimapa (`userData.noMap`).

## Cuándo está hecha
Fabri lo probó (una sala con su cartel; la ciudad con `?test&probar=estano&soldados=4` y estaño prendido) y lo deja así o lo ajusta.

## Notas
- 2026-12-18 — Gabi — Creada al cerrar LG15.
