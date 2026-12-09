---
id: FL3
dueño: Lucho
tipo: lógica
prioridad: alta
estado: no hecho
relacionadas: [FL4, FL2, F27, L52, L51]
---
## Qué hay que hacer
Que un grupo de enemigos pelee como grupo y no como una fila que te persigue en línea recta (`src/character/npc.js`,
`guard.js`, `allomancer.js`). Hoy todos atacan a la vez si están a tiro, no se separan entre ellos (se atraviesan) y
nadie rodea al jugador: cada uno corre derecho a ti. Hito: H2 (encuentro de L52 con oleadas).

1. **Turnos de ataque (tokens)**: un coordinador por objetivo reparte permisos de atacar: como máximo 2 a la vez
   cuerpo a cuerpo y 1 a distancia (hipótesis, ajustables). Sin token, el NPC no empieza un ataque. El token se
   devuelve en `attack:end`/`attack:cancel` (FL4) o si el NPC cae; el que lleva más tiempo esperando tiene prioridad,
   y el que está a tu espalda pide menos (no castigar por algo que no se ve). El koloss (L51) cuenta como 2.
2. **Anillo de espera**: el que no tiene token se queda a 3,5-5 m en un lugar del anillo alrededor del jugador,
   repartidos en ángulo (no amontonados) y prefiriendo tus costados y tu frente visible. Se mueve de lado
   (circula) mirándote, con pausas, y cada tanto amaga (un paso adelante y atrás) sin atacar.
3. **Separación**: los NPC no se atraviesan entre sí ni atraviesan al jugador (empuje suave por radio, como
   `separationWeight` de DetourCrowd); el empujado por acero sí puede chocar y voltear a otro.
4. **Flanqueo**: si hay 3 o más, uno busca tu espalda, pero sin atacar por la espalda sin token.
5. **Reacción al grupo**: si cae uno cerca, los otros dudan un instante (0,3-0,5 s) o retroceden; con el cinc
   (`rioted`) se ignoran los tokens (más peligrosos, más torpes), con el latón (`soothed`) devuelven el token.
6. Expone lo que necesita el cuerpo (F27): la velocidad deseada respecto de hacia dónde mira, para que el gesto
   sepa si avanza, retrocede o camina de lado.

## Cuándo está hecha
Con `?soldados=5` y peleando: nunca pegan más de 2 a la vez, los demás circulan alrededor sin amontonarse ni
atravesarse, alguien te busca la espalda, y al soltar tokens entran los que esperaban. Un chequeo nuevo cuenta
ataques simultáneos y distancia mínima entre NPC durante 30 s de pelea simulada.

## Notas
- 2026-12-08 — Fabri — Creada desde la investigación de combate de NPC. Antecedente de la técnica: el sistema de
  tokens de ataque de los juegos de acción en tercera persona y la separación de DetourCrowd (recastnavigation). Se
  puede hacer sin navmesh (en campo abierto alcanza); con FL2 el anillo usa puntos de la navmesh.
- 2026-12-08 — Lucho — FL4 ya está en develop: contrato `npc.attack` y `NPC_EVENTS` (`npc.js`); `guard.js` tiene `ATTACKS`, `alert()` y el hook `player.invulnerable()` que lee `player.ctl.roll.iframes`.
