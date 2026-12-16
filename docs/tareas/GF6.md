---
id: GF6
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [G26, GL13, LG2, LF2]
---
## Qué hay que hacer
Los gestos del koloss con arma (espada, espada rota y hacha) para los ataques de GL13. Hoy solo tiene los de puño (`kolossSmash` y `kolossSlam` en
`reactions.js`, LF2). El cuerpo de Meshy copia las articulaciones del monigote (`koloss-skin.js`), así que alcanza con los gestos del monigote.

- **Cómo la lleva:** quieto, caminando y corriendo, con una mano o con las dos según el arma.
- **Espada:** cortes amplios, en diagonal y de costado.
- **Espada rota:** golpes cortos y rápidos, más de punta.
- **Hacha:** hachazo de arriba, pesado, y barrido horizontal.

Cada gesto con su anticipación bien leída (que se vea venir) y el momento del golpe donde lo marque GL13. Las armas las agarra la mano (G26 pone el modelo).

## Cuándo está hecha
Un koloss con cada arma la lleva y la usa con gestos propios. Lo prueba Fabri y lo aprueban los tres.

## Notas
- 2026-12-15 — Gabi — Creada por Gabi para Fabri. La lógica es GL13 (Lucho); los modelos y los efectos, G26 (Gabi).
