---
id: FL5
dueño: Lucho
tipo: lógica
prioridad: media
estado: hecho
relacionadas: [FL4, F29, F30, L28]
---
## Qué hay que hacer
La defensa del jugador frente a los ataques nuevos de FL4 (`src/character/melee.js`, `controller.js`, `vitals.js`).
Hoy la voltereta no da invulnerabilidad (lo único invulnerable es el respiro de 0,4 s tras recibir daño) y el
jugador no se tambalea: un golpe de 20 o más solo le corta el suyo.

1. **Invulnerabilidad en la voltereta**: una ventana dentro de `ROLL_TIME` (hipótesis: de 0,08 a 0,4 s de los 0,75)
   en la que los ataques de NPC fallan (`attack:hit` con fallo, FL4). Que sea un dato (`controller.roll.iframes`)
   para que F29 y FG2 puedan mostrar la esquiva perfecta.
2. **Esquiva perfecta**: si el golpe habría pegado dentro de los primeros 0,15 s de la ventana, el jugador gana un
   instante de ventaja (el atacante queda expuesto 0,3 s más); lo muestra F30 con una cámara lenta corta.
3. **Aguante del jugador (poise)**: los golpes leves no lo interrumpen si está en su golpe pesado o remate; los
   fuertes (koloss) lo tumban (`hurt` de F10) y los medios lo tambalean 0,3 s.
4. **Parry y guardia contra el repertorio**: parar la estocada y el barrido igual que ahora; el `lunge` rompe la
   guardia si no se esquiva; el golpe en área del koloss no se para (solo esquiva).

## Cuándo está hecha
Rodar a través de una estocada no hace daño si se hizo a tiempo; tarde, sí. La esquiva perfecta deja al soldado
expuesto. Los golpes leves no interrumpen el remate. Chequeo `golpe` ampliado en verde.

## Notas
- 2026-12-08 — Fabri — Creada desde la investigación de combate de NPC. Los tiempos son hipótesis. Fabri hace la
  parte de cuerpo y cámara (F29, F30).
- 2026-12-08 — Lucho — FL4 ya está en develop: contrato `npc.attack` y `NPC_EVENTS` (`npc.js`); `guard.js` tiene `ATTACKS`, `alert()` y el hook `player.invulnerable()` que lee `player.ctl.roll.iframes`.
- 2026-12-09 — Lucho — Implementada en rama `FL5-defensa` (valores = hipótesis, a ajustar jugando):
  - **Voltereta invulnerable:** `ctl.iframes` (`controller.js`) devuelve `{ t, perfect }` entre 0,08 y 0,4 s de empezar la voltereta (no el deslizamiento), o null. `ROLL` exporta tiempo, ventana y perfecta. `roll` sigue siendo el número 0 a 1 de siempre (no se cambió para no romper moves.js ni player.js). `main.js` pasa `invulnerable` y `dodge` a soldado y koloss; el ataque que habría pegado y encuentra la ventana falla.
  - **Esquiva perfecta:** golpe dentro de los primeros 0,15 s de la ventana (hasta ~0,23 s de rodar): evento nuevo `attack:dodge` (`{ npc, kind, perfect }`, en `NPC_EVENTS`) y la recuperación del atacante dura `EXPOSED` = 0,3 s más. F30 puede colgar la cámara lenta de ese evento.
  - **Aguante (`MELEE.POISE`):** menos de 12 de daño no interrumpe tu golpe ni te tambalea; de 12 a 22 te tambalea 0,3 s (`ctl.stagger`, `ctl.staggered`) y corta tu golpe salvo el remate; de 22 para arriba, o 14 si lo da un pesado (koloss), te tira (`ctl.knockDown` = el `hurt` de F10).
  - **Guardia (`MELEE.UNBLOCKABLE`/`BREAKS_GUARD`):** la estocada y el barrido se bloquean como antes; el `lunge` rompe la guardia ('Guardia rota'; un parry a tiempo sí lo frena); el `slam` del koloss ni se bloquea ni se para.
  - Chequeo `defensa` nuevo: voltereta perfecta sin daño con el soldado expuesto, ventana medida cuadro a cuadro, rodar tarde o no rodar duele, aguante leve/mediano/fuerte, estocada bloqueada, lunge y slam no.
  - No cubierto por el chequeo: que el remate (4° golpe) siga si te dan un golpe mediano (solo la regla en el código); lo prueba Lucho a mano. Avisar a Fabri (F29/F30) del evento `attack:dodge` y de `ctl.staggered`/`knockDown`.
- 2026-12-09 — Lucho — Aprobada por Lucho.
