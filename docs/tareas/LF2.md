---
id: LF2
dueño: Fabri
tipo: gesto
prioridad: media
estado: hecho
relacionadas: [L51, LG2]
---
## Qué hay que hacer
Gestos del koloss de L51: caminar pesado, anticipación y golpe de frente, anticipación y golpe en área, recuperación,
recibir golpe, caer. Contrato: la lógica (L51) dice cuándo empieza cada ataque y cuándo pega (`hit`); el gesto tiene que
pegar en ese cuadro. Placeholder mientras: el monigote grande.

## Cuándo está hecha
Con `?koloss=1` cada ataque se lee antes de pegar y el golpe coincide con el daño. Fabri la aprueba jugando.

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del plan para H2 y la limpieza.
- 2026-12-09 — Fabri — Gestos del koloss hechos (falta que Fabri los apruebe jugando). (1) Paso pesado: `createStickman({ heavy })` y `createNpc({ heavy })` (0 a 1, por defecto 0 y no cambia a nadie más); el koloss lo pasa según su edad (0,6 a 1): base ancha, paso más largo y lento, sin fase de vuelo al correr, cadera que cae sobre cada pie y se bambolea, torso inclinado con los hombros adelante y brazos sueltos que van con retraso; todo en fracciones del alto, así que escala de 1,5 a 3 m. El koloss ya no adopta la guardia de lanza (`squared` en `npc.js` excluye `npc.heavy`). (2) `kolossSmash` en `ATTACK_POSES` (`reactions.js`): ambos brazos en alto detrás de la cabeza, torso arqueado y peso en el pie de atrás (se sostiene un instante para que se lea); el golpe baja en el último tramo de la anticipación y cae exactamente en t = 1 con los puños al piso, doblado hacia adelante; la recuperación queda agachado, brazos bajos y expuesto, y se endereza despacio. (3) `kolossSlam`: agachada profunda, después en puntas con los brazos abiertos y en alto (una V, silueta ancha y distinta del smash), golpe al piso con todo el cuerpo y los puños a los costados en t = 1, y recuperación agachado con las manos en el suelo empujándose para pararse. (4) `koloss.js`: solo `pose` de `ATTACKS` (`kolossSmash`, `kolossSlam`), `heavy` en el `createNpc` y `npc.flinch = 0.45`; tiempos y lógica sin tocar. (5) Golpes: se reusan los de F29 con `npc.flinch` (0 a 1, por defecto 1) que achica la reacción hacia el reposo, así apenas se le mueve el cuerpo; la caída es la de siempre (cae como un tronco y queda tirado). Revisado con `tools/npc-sheet.mjs`, que ahora tiene escenas del koloss (`k-smash`, `k-slam`, `k-smash-f`, `k-slam-f`, `k-walk`, `k-run`, `k-hit`, `k-heavyhit`, `k-ko`; `node tools/npc-sheet.mjs <regex> [escala de cámara]`).
- 2026-12-09 — Fabri — Aprobada jugando. Mergeada a develop.
