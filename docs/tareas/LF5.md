---
id: LF5
dueño: Fabri
tipo: gesto
prioridad: media
estado: hecho
relacionadas: [L76, L77, L78, LF4, LG4, FL6]
---
## Qué hay que hacer
Gestos de acero y hierro nuevos: `steel_shotgun` (Escopetazo: abanico de monedas con las dos manos, empujón corto), `iron_claw` (Garra: tirón con la mano abierta y recibir al NPC), `iron_swing` (Columpio: colgado de un ancla, balanceo y soltada), `iron_snatch` (Arrebatar: arrancar el arma y el empuje de devolución) e `iron_well` (Pozo gravitatorio: mano al piso o al punto marcado). Reutilizá los de las retiradas donde sirvan (`steel_spear`, `iron_hook`, `iron_drag`, `iron_disarm`, `iron_mass_yank`).

## Cuándo está hecha
Cada una con su gesto (o anotado que reutiliza uno), pegando donde la lógica emite `cast:hit`. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios).
- 2026-12-10 — Fabri — Hechos los cinco, falta que Fabri los pruebe (panel º, pestaña Gestos). Nuevos: `steel_shotgun`,
  `iron_claw`, `iron_well`. `iron_swing` sale del Gancho viejo: solo el momento de agarrarse (el balanceo y la soltada ya los
  hace el cuerpo con `ctl.swinging`). `iron_snatch` es el Desarme; la devolución con acero reutiliza el gesto de empujar
  (`player.gesture('push', …)`) y el NPC, la postura `disarmed` (F29). Para L76, L77 y L78: los de hierro salen solos con
  `cast:start`; el de acero lo pide la lógica con `player.skill('steel_shotgun', hacia, segundosHastaElGolpe)`, como los
  otros de acero.
- 2026-12-10 — Fabri — L76 ya está en develop: el Escopetazo usa este gesto solo (pide el golpe a los 0,3 s) y suena: el golpe
  del acero con las cinco monedas encima (LF9).
- 2026-12-10 — Fabri — Probado el Escopetazo: pidió que fuera una escopeta de verdad. Ahora es un cono que a quemarropa entra entero
  y hace volar al enemigo, con retroceso, patada de cámara y un tiro de escopeta grabado (cinco para elegir en `?sonidos`). Cambia la
  mecánica de L76: Lucho la revisa en FL6. El efecto del tiro es provisional (LG4). Garra, Columpio, Arrebatar y Pozo se ven en el panel º
  (Gestos) hasta que estén L77 y L78.
- 2026-12-10 — Fabri — El Escopetazo seguía sonando a arma de fuego: ahora el tiro elegido en `?sonidos` va apagado (solo el
  golpe grave) y mandan cinco monedas que cantan, el soplo del empujón y las campanitas del acero, con eco. Las monedas que
  pegan ya no usan la grabación de bala en la carne. Falta que Fabri lo pruebe.
- 2026-12-10 — Fabri — Escopetazo aceptado para seguir, pero el resultado no le gusta: queda como provisional, no como terminado a su gusto.
- 2026-12-11 — Fabri — Probada y aprobada por Fabri. En `develop`. El Escopetazo, que había quedado provisional, también le gusta ahora (F34). El balance lo revisa Lucho en FL6 y el efecto, Gabi en LG4.
