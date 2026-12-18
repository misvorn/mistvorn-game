---
id: GF7
dueño: Fabri
tipo: revisión
prioridad: baja
estado: no hecho
relacionadas: [FG6]
---
## Qué hay que hacer
Revisar un cambio chico que Gabi hizo en tu sombra de contacto (`src/character/contact-shadow.js`) con FG6: con los rincones oscuros nuevos
(`post.js`, oclusión), el disco del cuerpo parado se veía como un círculo. Ahora, en el piso, el disco del cuerpo queda al 60 % del tamaño y a la
mitad de oscuro (`ON_GROUND`, `GROUND_R`, `GROUND_A`); desde 0,6 m del piso vuelve a ser el de siempre, así sigue sirviendo para medir el salto.
Los discos de los pies no cambiaron.

## Cuándo está hecha
Fabri lo probó (parado, saltando, colgado y agachado) y lo deja así o ajusta los números.

## Notas
- 2026-12-17 — Gabi — Creada al cerrar FG6.
