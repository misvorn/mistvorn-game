---
id: GL5
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [LG6, LG7, LG10]
---
## Qué hay que hacer
Revisar los toques chicos que hizo Gabi en la lógica al hacer los efectos (LG6, LG7 y LG10), ya en develop, y
confirmarlos o cambiarlos:

1. **Pasiva de estaño** (`senses.js`, `EAR_THROUGH = false`): Gabi no quiere que la pasiva (Sentidos agudos) deje ver a
   nadie a través de las paredes; eso queda para las activas (Marca y Sentidos extremos). Si estás de acuerdo, hay que
   ajustar el texto de `tin_senses` y la estación "Sentí a alguien a través del muro".
2. **`tin-skills.js`**: `ownTrail` (el efecto dibuja el Rastro y la lógica deja de dibujar la cinta), `trailPaths`
   (de dónde salen las huellas) y `sightDelay` (los Sentidos extremos esperan 0,7 s antes de mostrar a través de las
   paredes, mientras giran las brumas).
3. **`npc.js`**: solo se exportó `STATE_LABELS`, para el marco del blanco.
4. **Marco del blanco** (`target-frame.js`): qué habilidad pone cada estado (`STATE_SKILL`, para el ícono) y qué hace
   cada uno (`STATE_INFO`, el cartel al pasar el mouse). Los escribió Gabi a ojo: Furia → Arenga, Avaricia → moneda,
   Aturdido → Embestida, y los textos. Corregir lo que no coincida con la lógica.

## Cuándo está hecha
Cada punto confirmado o cambiado por Lucho, con su nota acá.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Lucho al mergear LG4 a LG11 a develop.
- 2026-12-12 — Gabi — Agregado por G24 en `bronze-skills.js`: `ownArrow`, `ownReserves` y `readsReserves` (vfx.js dibuja Sentir el golpe y Leer reservas; la lógica deja de dibujar la flecha provisoria y la línea de reservas del cartel).
- 2026-12-12 — Gabi — G24: el evento 'warning' de `bronze-skills.js` lleva también `npc` (el atacante), para los pulsos con su silueta.
- 2026-12-12 — Gabi — G24: `senses.js` tiene `onPulse`: si está puesto, el pulso del bronce de una persona con monigote lo dibuja vfx.js con su silueta en vez de la esfera (el contador `pulses` sigue igual).
- 2026-12-12 — Gabi — G24: `bronze-skills.js` tiene `ownTags` (oculta el cartel de texto; se sigue llenando para el chequeo) e `info(npc)` ({ recognized, metals, level, boss, group }). Las estrellas de los jefes salen rojas si el NPC tiene `boss: true`: hoy ningún enemigo lo tiene; cuando haya jefes, ponérselo.
- 2026-12-12 — Gabi — G24: la mira (`target-hud.js`) escucha `attack:start`, `attack:cancel` y `attack:incoming` de NPC_EVENTS y las monedas enemigas (`coins.events` 'launch' con `owner`) para el aviso de dirección; recibe `player` en `createTargetHud`.
- 2026-12-12 — Gabi — G24: en `steel-skills.js`, el color de la estela de las monedas del Escudo (shader `haze`) pasó de (0.5, 0.66, 0.95) a azul acero (0.35, 0.6, 1.0) con alfa 0.6. Solo color.
- 2026-12-12 — Gabi — G25: la Discordia pasa a mantener y soltar (`ZINC.DISCORD_HOLD`, en `zinc-skills.js`), con `discordAiming` y `discordTarget()` para el fantasma. Soltando sin nadie a tiro paga y recarga igual (por cómo `slots` maneja las `aimed`): ¿se devuelve?
- 2026-12-12 — Gabi — FG2: `attack:start` de `guard.js` y `koloss.js` lleva `shape` (la definición del ataque: reach, width, arc, radius, step) y `dir`, para la zona en el piso. `npc.onlyAttack` (de la estación, `only`) hace que `choose` use solo ese ataque: es para la sala de golpes.
- 2026-12-12 — Gabi — FG2: `guard.js` expone `npc.spear` ({ group, head, length }) para el brillo y la estela de la lanza.
- 2026-12-12 — Gabi — FG3: el sol y la luna alumbraban desde abajo del piso (`weather.js`, la posición con -100 en vez de 100); corregido, con `bias` de sombra en `main.js`.
  La bruma de noche y la ceniza tienen cinco niveles según el clima (`mistLevel`, `ashLevel`). `sightRange` no mira esos niveles: con la bruma en 5 los
  enemigos te ven desde más lejos de lo que vos los ves a ellos. A decidir por Lucho.
