---
id: LF8
dueño: Fabri
tipo: gesto
prioridad: media
estado: hecho
relacionadas: [L80, L81, L82, LF4, LG6, LG8, LG9]
---
## Qué hay que hacer
Gestos de estaño, cobre y bronce nuevos: `tin_read` (reacción al esquivar justo), `tin_trail`, `copper_cloud` (lanzar el humo), `copper_vanish` (pose y salida de la invisibilidad), `copper_decoy` (lanzar el clon), `copper_mirror`, `copper_step` (dash con estela; coordiná con el dash de peltre), `bronze_pulse`, `bronze_probe`, `bronze_warning`, `bronze_reserves` (las dos pasivas casi sin gesto) y `bronze_heartbeat`. Muchas son pasivas o de percepción: alcanza con una postura de concentración compartida.

## Cuándo está hecha
Cada habilidad activa tiene gesto (o anotado que reutiliza), y las pasivas dicen que no llevan. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
- 2026-12-10 — Fabri — Hecha, falta que Fabri la pruebe. Nuevos: `tin_read`, `copper_cloud`, `copper_mirror`,
  `copper_step`, `bronze_heartbeat` y `copper_vanish_end` (la salida de la invisibilidad: no es un casteo, la lógica la
  pide con `player.skill('copper_vanish_end', hacia)` si termina sola; si la corta un ataque, la salida es el ataque).
  `tin_trail` es el Cazar viejo y `bronze_probe` el Foco; `copper_vanish`, `copper_decoy` y `bronze_pulse` quedan. Sin
  gesto: `bronze_warning` y `bronze_reserves` (pasivas). Para L80-L82: `tin_read` se pide al esquivar justo (dura 0,8 s);
  `copper_step` con `ctl.charge`, igual que el paso de peltre.
- 2026-12-10 — Fabri — Marca del cazador y Sentidos extremos rehechos a su pedido. La marca, como el Track de Bounty Hunter: se la
  lanza con dos dedos, queda un ojo de bruma sobre la presa (se ve a través de las paredes) y deja un rastro de bruma por donde
  pasa. Los Sentidos extremos, como el Ultra Instinto: se queda quieta, revienta en bruma de plata y le queda un aura que sube
  mientras duran. Son gesto y efecto (`vfx.js`, `mark` y `extreme`); el efecto es provisional hasta que Gabi lo vea (LG6). La mecánica no cambió:
  no esquiva sola.
- 2026-12-10 — Fabri — Marca del cazador aprobada. El aura de los Sentidos extremos tapaba la vista: ahora es casi todo aire, un velo
  apenas y hebras finas y brillantes que suben; el estallido quedó más chico y se sacó la silueta que dejaba al correr (la cámara va
  detrás y la atravesaba). Falta que Fabri la pruebe.
- 2026-12-10 — Fabri — Sentidos extremos aceptados para seguir, pero el resultado no le gusta: quedan como provisionales, no como terminados a su gusto.
- 2026-12-11 — Fabri — Probada y aprobada por Fabri. En `develop`. Los Sentidos extremos, que habían quedado provisionales, también le gustan ahora (F34).
