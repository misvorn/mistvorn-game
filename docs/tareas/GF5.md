---
id: GF5
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [LG2, LF2]
---
## Qué hay que hacer
Un rugido del koloss al entrar en furia (menos del 40 % de vida, `KOLOSS.RAGE_AT`): echa los brazos y el pecho atrás y grita, cerca de 1 s. Hoy pasa de un
golpe al otro sin ningún gesto. El efecto ya está (LG2, ticket 2: se le encienden las rajaduras, onda de polvo y temblor, `rage()` en `vfx.js`) y funciona sin él.

Para pensar: si el rugido lo frena (una ventana para pegarle), es lógica y va con Lucho; si es solo de la cintura para arriba, puede hacerlo caminando.
De paso, los brazos del cuerpo nuevo son más gruesos que los del monigote: mirar que no se metan en el pecho.

## Cuándo está hecha
Al bajarlo del 40 % de vida, ruge una vez y sigue peleando. Lo aprueba Gabi, que lo pidió.

## Cómo probarla
`?test&koloss=1&tamano=3` y pegarle hasta que se enfurezca (con `&furia` alcanza un golpe).

## Notas
- 2026-12-13 — Gabi — Creada por Gabi para Fabri al hacer la furia (LG2, ticket 2).
