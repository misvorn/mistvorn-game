---
id: LG6
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L80, LG3, LF8]
---
## Qué hay que hacer
VFX de estaño: `tin_trail` Rastro (halo de humo o bruma de color estaño, más chico que el enemigo, de **10 pasos del pasado y 10 del futuro** de la patrulla de los 3 NPC más cercanos; se difumina del pasado hacia el futuro; parecido a ver a través de la pared con estaño encendido pero más chico), `tin_read` (marca del ataque antes de salir y destello del haste al esquivar justo). Los sentidos de las que quedan (G15) no cambian.

## Cuándo está hecha
El halo se lee de pasado a futuro y se difumina, sin ocultar al NPC. Gabi lo prueba.

## Tickets
Uno por poder: Gabi describe el efecto (o se usa lo que ya pide esta tarea), se programa y lo aprueba jugando en
`?sala=prueba-estano`. Push recién con todos en `[x]`.
- [x] 1. `tin_trail` (Rastro): huellas de bruma de estaño en el piso, de a una: al usarlo, una donde está cada uno de
  los 3 que no te vieron; después una por paso (pies alternados), hasta 10, del 10 % la más vieja al 70 % la última;
  56 % de forma y el resto bruma; a través de las paredes (son pasos oídos) e inclinadas hacia la cámara. Reemplaza la
  cinta con flechas (F34; `tin-skills.js` la deja de dibujar con `ownTrail`). Aprobado por Gabi el 2026-12-12.
- [x] 2. `tin_mark` (Marca del cazador): queda la de Fabri (LF8), que gustó: hilo de bruma a la presa, ojo de bruma
  sobre la cabeza, rastro dorado por donde pasa y la burbuja de estaño. Aprobado por Gabi el 2026-12-12.
- [x] 3. `tin_senses` (Sentidos agudos, pasiva): Gabi no quiere que la pasiva deje ver a través de las paredes (solo
  las activas: Marca y Sentidos extremos). `senses.js`: `EAR_THROUGH = false`. Falta el acuerdo de Lucho, y si va,
  ajustar su texto y la estación "Sentí a alguien a través del muro". Aprobado por Gabi el 2026-12-12.
- [x] 4. `tin_extreme` (Sentidos extremos): como el Pozo pero sin lo brusco (Gabi): muchas ráfagas
  sutiles de bruma de estaño dorada que giran rápido en ella 0,7 s; al juntarse se sueltan apenas y recién ahí se ve a la gente (el
  humo detrás de las paredes y el reborde de los que se ven: `tin-skills.js` ahora tiene `sightDelay`, que fija vfx.js).
  Aprobado por Gabi el 2026-12-12.
- [x] 5. `tin_read` (Lectura de combate): el arco sobre el que ataca y el haste al esquivar justo (F34), y un medio
  círculo fino alrededor de la mira, por fuera, del lado del golpe, que se cierra de las puntas al medio y pasa de ámbar
  a rojo; si el que ataca no está a la vista, el borde de la pantalla de ese lado se enciende en rojo. Aprobado por Gabi
  el 2026-12-12.
- [x] 6. El ojo de alerta del vigía (LF3): "hacelo y lo vemos": el ojo, más tres toques de
  cuerno, cada uno un aro de bruma roja que se abre desde la cabeza y un latido del aire. Aprobado por Gabi el 2026-12-12.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-10 — Fabri — Fabri pidió otra Marca del cazador y otros Sentidos extremos, así que estos dos sí cambiaron (`vfx.js`: `mark`, `markSign`, `extreme`, `auraMist`). Son provisionales: miralos y ajustalos a tu criterio (LF8).
- 2026-12-10 — Fabri — También es provisional el ojo de alerta del vigía que toca el cuerno (`vfx.js`: `alertSign`, sale de `markSign`; LF3).
- 2026-12-10 — Fabri — Los Sentidos extremos provisionales no le gustan a Fabri: conviene rehacer el efecto, no partir de este. La Marca del cazador sí le gustó.
- 2026-12-11 — Fabri — Mi parte (LF8) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de estaño (Marca, Sentidos extremos, ojo de alerta, Lectura de combate y Rastro). Recordatorio: los Sentidos extremos hay que rehacerlos; la Marca del cazador gustó.
- 2026-12-11 — Gabi — Sala `?sala=prueba-estano` (el nivel de estaño con el estaño siempre encendido; se borra al cerrar). Rastro, Sentidos extremos, Lectura y ojo del vigía hechos según lo que pidió; Marca y Sentidos agudos quedan como estaban. A prueba.
- 2026-12-11 — Gabi — Segunda vuelta: la pasiva ya no ve a través de las paredes (cambio de juego: hay que acordarlo con Lucho), el Rastro pasa a huellas y los Sentidos extremos más sutiles, en 0,7 s.
- 2026-12-12 — Gabi — Rastro: las huellas se ven a través de las paredes (son pasos oídos) y un 20 % menos definidas (56 %
  de forma). Lectura: un medio círculo fino alrededor de la mira, como un tercer aro por fuera de la mira de siempre, del
  lado del golpe; si el que ataca no está a la vista, se enciende en rojo el borde de la pantalla de ese lado, como
  cuando baja la vida. Regla para todo: las señales se resuelven cerca de la mira. Lo demás de estaño, aprobado.
- 2026-12-12 — Gabi — Rastro: huellas de a un pie (0,75 m entre pasos). Atrás aparecen desde que lo usás, a medida que
  camina, hasta 10 (con el undécimo se borra el primero), del 10 % la más vieja al 70 % la última. Adelante, las 10 por
  donde va a pasar, del 70 % al 10 %. Cada huella se inclina hacia la cámara (35°) para que se lea en perspectiva.
- 2026-12-12 — Gabi — Rastro rehecho de cero: al usarlo, una huella donde está cada uno; después una por cada paso que da
  (pies alternados), hasta 10 (la undécima borra la primera), del 10 % la más vieja al 70 % la última. Sin huellas adelante.
- 2026-12-12 — Gabi — Aprobado y mergeado a develop (junto con LG4 a LG11). Sin chequeos de la regla 15: Gabi pidió mergear solo con el build y las pruebas cortas del laboratorio. Las salas de prueba (`?sala=prueba-1`, `prueba-2`, `prueba-estano`, `prueba-cinc`, `prueba-laton`, `prueba-cobre`, `prueba-bronce`) quedan en develop por ahora, por decisión de Gabi (excepción a la regla 21). Para Lucho: GL4 (la Lluvia) y GL5 (lo que se tocó de su lógica). Para Fabri: GF3.
