---
id: GF4
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [FG2, F28]
---
## Qué hay que hacer
Arreglar cómo se ve la estocada (`thrust`) del soldado cuando falla. Gabi, jugando: si acierta o le hacés parry se ve
bien; si la esquivás, la lanza "se corre hacia abajo" y queda raro.

Medido en el laboratorio (2026-12-12): la punta está a 1,15 m de altura al pinchar y cae a 0,6 m en unos 0,1 s, apenas
empieza la recuperación. El movimiento es el mismo si pega y si falla: son las claves `t: 2.3` y `t: 2.65` de
`ATTACK_POSES.thrust` (`reactions.js`), con la lanza baja y la inclinación en 0,4. Al acertar seguramente lo tapa la
reacción del jugador; al fallar queda a la vista. (Con parry queda aturdido y entra otra pose.)

A criterio de Fabri: bajar menos la lanza o más lento, sostener el pinchazo un momento al fallar, o una recuperación
propia del golpe fallado (`attack:hit` con `hit: false` avisa al terminar la fase activa). Mirar si la embestida
(`lunge`, `t: 2.15`) necesita lo mismo.

## Cuándo está hecha
Esquivando la estocada, la lanza vuelve a la guardia sin el salto hacia abajo, y el golpe que acierta se ve como hoy o
mejor. Lo aprueba Gabi, que lo pidió.

## Cómo probarla
`?sala=prueba-golpes`, estación Estocada: esquivarla con doble toque de costado.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Fabri al hacer los efectos de FG2.
