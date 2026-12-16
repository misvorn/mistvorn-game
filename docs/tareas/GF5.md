---
id: GF5
dueño: Fabri
tipo: gesto
prioridad: media
estado: no hecho
relacionadas: [LG2, LF2]
---
## Qué hay que hacer
Un rugido del koloss cuando su furia llega al 100 % (`npc.fury`, a los 20 s de pelea): echa los brazos y el pecho atrás y grita, cerca de 1 s. Hoy pasa de un
golpe al otro sin ningún gesto. El efecto ya está (LG2, ticket 2: onda de polvo y temblor, `frenzied()` en `vfx.js`) y funciona sin él.

Para pensar: si el rugido lo frena (una ventana para pegarle), es lógica y va con Lucho; si es solo de la cintura para arriba, puede hacerlo caminando.
De paso, los brazos del cuerpo nuevo son más gruesos que los del monigote: mirar que no se metan en el pecho.

## Cuándo está hecha
Al llegar su furia al máximo, ruge una vez y sigue peleando. Lo aprueba Gabi, que lo pidió.

## Cómo probarla
`?test&koloss=1&tamano=3` `&furia=90`: a los 2 s de pelear llega al máximo.

## Notas
- 2026-12-13 — Gabi — Creada por Gabi para Fabri al hacer la furia (LG2, ticket 2).
- 2026-12-15 — Gabi — LG2 ya está en develop: la furia llega al 100 % a los 20 s (`npc.fury`), con onda de polvo y temblor; falta el rugido.
