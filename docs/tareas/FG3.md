---
id: FG3
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [F34, FG2, LG6, G16, G17, G18, G19]
---
## Qué hay que hacer
Revisar y hacer definitivo lo visual que F34 dejó **provisional** (en `develop`).

- **Bruma de partículas** (`src/allomancy/smoke.js`, con three.quarks, MIT): jirones con textura propia (`smoke.png`, generada por nosotros)
  en lugar de las bolas con ruido. Sigue tu criterio: bruma y ondas de aire. Tres piezas: `puff`, `ring` y `streaks`. Cuesta menos de 1 ms por
  cuadro con una nube, un señuelo y un pozo a la vez.
- *(Pasa a LG4–LG9, ver nota del 2026-12-11)* **Efectos de L77 a L82**, que no tenían: Garra, Arrebatar, Pozo, Paso, Frenesí, Posponer, Contragolpe, los tres de latón, los cinco de cobre
  y los tres de bronce. Usan los nombres y colores de tus ramas `G16` a `G19`, que no están mergeadas y son para las habilidades viejas: al
  traerlas, va a haber conflicto en `vfx.js` (`aimed`, `pulse`, `decoy`, `OTHER_EVENTS`).
- **Luz y niebla** (`weather.js`, `paint.js`): la niebla era más clara que el cielo y Vin, una silueta negra. Se cambiaron los colores de
  niebla, sol y ambiente, y Vin tiene un borde de luz (`rimLight`). Las montañas y el volcán se funden en la niebla.
- **Enemigos delante de la cámara:** se deshacen en puntos (`nearFade`).

- *(Pasa a LG4–LG9)* **Cinc (L83) y latón (L84), Ancla de vuelo, Lectura de combate y Postergar** (2026-12-10): efectos provisionales. La barra de Discordia y
  Aplacar y las cargas son un arco y brasas sobre el enemigo (`gaugeSign`).
- **Mira nueva** (`target-hud.js`): trazos que se cierran, esquinas sobre el blanco y rombo donde pega la moneda. El texto sigue opcional.

## Cuándo está hecha
Gabi aprobó o rehízo luz y niebla, la bruma de partículas, los enemigos delante de la cámara y la mira nueva. Lo provisional de cada metal se cierra en LG4 a LG9, y `vfx.js` deja de decir "provisional" cuando se cierra la última.

## Notas
- 2026-12-10 — Fabri — Creada.
- 2026-12-11 — Fabri — F34 ya está en `develop`.
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Gabi): revisarlo por partes, no todo junto. Primero luz y niebla (afecta todo, y ahora la bruma va
  solo de noche, blanca y gris como en los libros); después los efectos por metal en LG4 a LG9, para no tener dos tareas sobre lo mismo. Fabri aprobó
  jugando (2026-12-11) todo lo que hay, también lo que antes no le gustaba, así que nada urge rehacer: queda a criterio de Gabi. Las ramas `G16` a `G19`
  son para habilidades viejas: tomar de ahí los colores, no mergearlas.
- 2026-12-11 — Lucho — Revisión de las tareas de Gabi: esta tarea queda en luz y niebla, bruma de partículas, enemigos delante de la cámara y mira. Los efectos provisionales por metal (L77–L84, Ancla, Lectura, Postergar) los cierra cada tarea de metal: acero e hierro LG4, peltre LG5, estaño LG6, cinc y latón LG7, cobre LG8, bronce LG9. Misma idea que propuso Fabri, para no tener dos tareas sobre lo mismo.
