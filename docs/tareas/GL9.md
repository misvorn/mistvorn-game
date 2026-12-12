---
id: GL9
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [FG2, GL8]
---
## Qué hay que hacer
Que rodar de costado a tiempo contra la estocada y la embestida cuente como esquiva perfecta. Hoy casi nunca cuenta, y es
la forma más natural de esquivarlas.

Por qué: `attack:dodge` sale solo si seguís dentro de la forma del ataque durante la fase activa (`inShape` e
`invulnerable`, en `advance` de `guard.js`). La zona es angosta (`width` 0,7 m) y la voltereta va a 7,5 m/s: cuando el
golpe llega ya saliste, y cuenta como que el soldado le erró solo (`attack:hit` con `hit: false`). Sin el aviso no hay
enemigo expuesto, ni la velocidad de Lectura de combate, ni el efecto de FG2.

Medido en el laboratorio (2026-12-12), rodando entre 6 y 12 cuadros antes del golpe, un intento por cuadro (7 por caso):

| Ataque | De costado | Hacia atrás |
|---|---|---|
| Estocada | 1 de 7 | 6 de 7 |
| Barrido | 7 de 7 | 5 de 7 |
| Embestida | 1 de 7 | 0 de 7 (queda fuera de alcance: ver GL8) |

Propuesta a criterio de Lucho: que cuente si la voltereta empezó adentro de la zona y, cuando el golpe llega, está en la
ventana de invulnerabilidad, aunque ya haya salido. Revisar también `koloss.js`.

## Cuándo está hecha
Rodando de costado dentro de la ventana de la esquiva perfecta, la estocada y la embestida la cuentan; y salir caminando
de la zona, no. Lo aprueba Gabi, que lo pidió.

## Cómo probarla
`?sala=prueba-golpes`, estaciones Estocada y Embestida: doble toque de costado apenas la mira destella en blanco. Si
cuenta, queda una silueta de bruma blanca donde estabas.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Lucho al hacer el efecto de la esquiva (FG2, ticket 5).
