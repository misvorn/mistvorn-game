---
id: LG1
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L41]
---
## Qué hay que hacer
El hilo de bruma del acero y el hierro (`src/allomancy/mist.js`, lo dibuja `steel-iron.js`) se ve casi igual cuando
solo estás mirando un metal que cuando lo estás empujando o tirando. Que se distinga al instante:
- mirando o a tu alcance: tenue, como hoy;
- agarrado: claramente activo (más grueso, más brillante, con movimiento), y distinto empujando (acero, hacia afuera)
  que tirando (hierro, hacia vos).
Sin cambiar a qué se agarra ni cuándo (eso es lógica de Lucho: `steel.grips.push/pull.target`).

## Cuándo está hecha
Jugando, se ve sin dudar si estás empujando, tirando o solo apuntando, también en movimiento y de noche. Lucho la
prueba en `?sala=acero` y en Luthadel.

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del pase de jugabilidad: "me molesta que el lazo de hierro/acero se vea igual mientras estás empujando/tirando que cuando solo estás mirando un elemento de metal".
