---
id: FL4
dueño: Lucho
tipo: lógica
prioridad: alta
estado: hecho
relacionadas: [F28, F29, FL3, FL5, L51, L52, L27]
---
## Qué hay que hacer
El contrato de los ataques de los NPC y un soldado que pelee de verdad (`src/character/guard.js`, `npc.js`). Hoy el
soldado tiene un solo ataque de 0,6 s que pega a los 0,24 s (`ATTACK_LEN` × `IMPACT_AT`), con un chequeo de distancia
en ese instante, ve solo por distancia (14 m, sin línea de vista) y solo pelea si lo provocaste. El gesto es el mismo
`push2` del empuje de acero. Hito: H2 (encuentro de L52). Lo mismo sirve para el koloss (L51) y los alománticos.

1. **Contrato del ataque** (lo consumen F28 para el gesto y FG2 para el efecto; mismo espíritu que `cast:start/hit/end`):
   `npc.attack = { kind, t, phase, windup, active, recover, at }` mientras ataca, con `phase` en `windup` → `active` →
   `recover`, y eventos `attack:start` (con `kind` y los tres tiempos), `attack:hit` (pegó o no, a quién, punto),
   `attack:end` y `attack:cancel` (aturdido, noqueado, parry, empujado). Sin entrada de gesto: el monigote actual.
2. **Tiempos legibles**: la anticipación del soldado hoy es 0,24 s, por debajo de lo que se puede leer y reaccionar.
   Hipótesis a probar en el encuentro: 0,45 a 0,7 s de anticipación, 0,1 a 0,15 s activos, 0,5 a 0,9 s de recuperación
   (ventana para contraatacar). Que queden en `GUARD` para que el balance (L54) los ajuste.
3. **Golpe con forma**: el daño sale durante `active` barriendo el alcance del arma (estocada: una línea de 2,4 m al
   frente; barrido: un arco de ~120°), no un chequeo de distancia en un instante. Si el jugador está en voltereta con
   invulnerabilidad (FL5) o fuera del barrido, falla y `attack:hit` lo dice (un fallo no muestra daño).
4. **Repertorio del soldado** (primeros tres, con `kind` distintos): `thrust` (estocada de frente, la base),
   `sweep` (barrido horizontal, castiga al que rodea) y `lunge` (estocada larga con un paso, desde 4 m, cierra
   distancia). Elige según distancia y ángulo, no al azar puro; no repite el mismo tres veces seguidas.
5. **Defensa del soldado**: a veces bloquea con la lanza el combo del jugador (`kind: 'block'`; el golpe hace poco
   daño y lo empuja), y retrocede un paso (`backstep`) si te quedás encima después de su recuperación.
6. **Percepción**: línea de vista con `ctl.cast` (como `allomancer.js`, `lineOfSight`) más oído (un golpe, una moneda o
   una pelea a menos de ~12 m lo alerta aunque no te vea); avisa a los soldados cercanos como `engage` de los
   alománticos. Se puede activar que peleen sin provocación en el encuentro (L52) con una opción, sin cambiar la ronda
   pacífica de la ciudad.

## Cuándo está hecha
Con `?soldados=1`: el soldado usa los tres ataques, cada uno con sus fases en `npc.attack` y sus eventos; la
anticipación se ve y da tiempo a esquivar o bloquear; un fallo no hace daño; bloquea a veces; no te ve a través de una
pared pero te oye pelear. Chequeo `soldado` ampliado (fases, fallo, barrido, línea de vista) en verde.

## Notas
- 2026-12-08 — Fabri — Creada desde la investigación de combate de NPC (Fabri). Fabri hace el gesto de cada fase
  (F28) y las reacciones (F29) con placeholder mientras tanto; los nombres de `kind` y fases se pueden cambiar, pero
  avisando. Los tiempos del punto 2 son hipótesis, no valores aprobados.
- 2026-12-08 — Lucho — Hecho (`guard.js`): contrato `npc.attack = { kind, t, phase, windup, active, recover, at }` y `NPC_EVENTS` en `npc.js` (`attack:start`, `attack:hit` con `hit` y `result`, `attack:end`, `attack:cancel` con `reason`), también en `window.game.npcEvents`. Repertorio en `ATTACKS`: thrust (0,55 / 0,12 / 0,6 s, 12 de daño, línea de 2,4 m), sweep (0,6 / 0,15 / 0,75, 10, arco de 120°, de cerca o si lo rodeás), lunge (0,5 / 0,15 / 0,9, 14, paso de 9 m/s desde 3-4,5 m); no repite tres veces. Pausa de 0,6 s entre ataques desde que termina el anterior. Bloqueo (35 %, `kind: block`, 20 % del daño y la mitad del empuje) solo contra puños de frente; `backstep` si te quedás a menos de 1,3 m en la pausa. Ve con línea de vista, oye una pelea a 12 m y avisa a los de al lado (`alert`, sin ponerlos en combate). `?hostiles` pelea sin provocación. El jugador: `melee.takeHit` devuelve el resultado; `invulnerable()` lee `player.ctl.roll.iframes` (lo pone FL5). Chequeo `soldado` ampliado; estados ajustado a los daños nuevos. soldado, golpe, estados, alomantico, coins, progreso, cinc y latón en verde.
- 2026-12-08 — Lucho — Aprobada por Lucho.
