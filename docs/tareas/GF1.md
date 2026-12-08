---
id: GF1
dueño: Fabri
tipo: otra
prioridad: media
estado: no hecho
relacionadas: [G12, G21, G20, F13, F5]
---
## Qué hay que hacer
Revisar y validar, jugando con Vin, que mis efectos y la capa van bien con tus animaciones:
- **Efectos de acero (G12)**: Ráfaga, Escudo, Campo magnético, Lanza y el reventón del escudo (Ráfaga con el escudo
  puesto). Salen en `cast:hit`, el golpe de tus gestos (F13): ¿la onda y la bruma salen en el momento y del lugar
  correctos (pecho y mano), o se adelantan, se atrasan o quedan corridas?
- **Moneda básica (G20, G12)**: ya no tiene ondas de aire; donde pega, bruma.
- **Capa de bruma (G21)**: con tus animaciones de caminar, correr, esprintar, rodar, saltar, volar y los gestos de los
  poderes. ¿Alguna tira atraviesa el cuerpo o los brazos, se traba o se ve rara en algún clip?

Prueba: `?skin=vin&soldados=2&capa`; las habilidades se aprenden con K. Hoja de cuadros: `node tools/steel-vfx-sheet.mjs`
(después de `npm run build`), y `node tools/cloak-check.mjs` para los contactos de la capa.

## Cuándo está hecha
Fabri anota abajo si lo valida o qué hay que cambiar (en qué clip o poder, y qué se ve mal). Si es algo mío, se lo
paso a Gabi como tarea.

## Notas
- 2026-12-08 — Gabi — Creada al cerrar G12 (y G20, G21): que Fabri revise que los efectos y la capa encajan con las
  animaciones y deje su comentario acá.
