---
id: GF1
dueño: Fabri
tipo: otra
prioridad: media
estado: hecho
relacionadas: [G12, G21, G20, F13, F5, FG1]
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
- 2026-12-08 — Fabri — Revisión técnica (medida en el juego; falta mi prueba a mano):
  - Efectos de acero: salen en el cuadro del golpe del gesto (Ráfaga y reventón 49, Escudo 27, Campo 43, Lanza 33
    cuadros desde soltar). Quieta, corriendo y en el aire nacen a 3-28 cm del pecho. Colgada nacen 55 cm abajo, y el
    anillo de la Lanza sale 50 cm debajo de la mano: pedí FG1 a Gabi.
  - De mi lado (arreglado en esta rama): apuntando hacia atrás de donde corría, solo giraban cabeza y un poco el torso
    y los brazos se deformaban; ahora la cadera va al blanco y retrocede de espaldas. Agachada, un poder la paraba.
  - Capa (hojas con `node tools/move-sheet.mjs <escena> capa`: rodar, deslizarse, volar, trepar): sigue bien los
    movimientos y no vi tiras atravesando brazos. Para que Fabri juzgue a ojo: al salir de rodar y al trepar quedan
    un par de tiras tiesas hacia atrás; volando tendida, la capa tapa casi todo el cuerpo. La moneda básica (G20) no
    la miré en imágenes.
  - Chequeos `skin anim feel move acero` en verde.
- 2026-12-08 — Fabri — Probada a mano y aprobada: efectos y capa van bien con las animaciones. Comentario aparte: los
  efectos de acero los haría más visibles y representativos (más azules, destellos en el reventón, una lanza que se vea).
- 2026-12-08 — Fabri — Al mergear, el chequeo `skin` quedaba en rojo en `develop` (tres de pared) por L44: la prueba
  dejaba caer a Vin quieta y esperaba llegar a la pared con el control aéreo viejo. Ahora arranca ya yendo hacia ella
  (1,1 m/s); lo que se exige no cambió. Chequeos `skin anim feel move acero` en verde.
