---
id: LG5
dueño: Gabi
tipo: vfx
prioridad: media
estado: hecho
relacionadas: [L79, LG3, LF6]
---
## Qué hay que hacer
VFX de peltre: `pewter_dash` (estela del paso), `pewter_riposte` (destello del contragolpe y la guardia rota), `pewter_postpone` (aura de lo postergado que se carga y se paga al final, que se lea la "deuda"), `pewter_charge` y `pewter_frenzy` (indicador de golpes seguidos).

## Cuándo está hecha
Cada una con su efecto, legible y sin tapar la pantalla. Gabi lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-09 — Gabi — Primera parte, probando peltre (sin aprobar todavía): **Embestida** con destello donde pega, freno
  del golpe (el de F30: la animación se congela un instante, el tiempo no) y temblor; contra una pared, además cascotes,
  polvo y onda (`crash.js`). **Contorno rojizo** alrededor del cuerpo, fino y traslúcido que se apaga hacia afuera (`aura.js`):
  quemando peltre al 30 %, avivando al 50 % y en la Furia entero (lo hereda `pewter_frenzy`). Es más rojo que el peltre de `metals.js`, a pedido de Gabi. El Martillazo (retirado)
  usa el mismo golpe de piso, que queda disponible para otra. `skin.js` suma el getter `root`. Que la Embestida rompa
  paredes destructibles es lógica: GL2. Faltan dash, contragolpe, postergar y el contador de golpes.
- 2026-12-09 — Gabi — Chispazo (`crash.glint`): al usar cualquier poder (en el pecho) y donde pega (en el blanco), un
  punto blanco y rayos finos con el color de su metal (`metals.js`), unos 0,12 s (Gabi lo pidió más largo que 0,05). Es general, no solo peltre; los
  básicos (empujar, tirar, la moneda) no lo llevan porque salen muy seguido.
- 2026-12-09 — Gabi — Embestida y golpe al piso más explosivos: chispazo grande (11-14 rayos, el doble de largo) y el
  freno del golpe pasa de 0,13 a 0,18 s para que el destello se vea con la pose quieta (`CRASH.STOP`).
- 2026-12-10 — Gabi — Peltre aprobado por Gabi jugando (Embestida, golpe al piso, contorno y chispazos). El chispazo
  pasa a las acciones sin metal (cuerpo a cuerpo, `melee.events`): blanco cálido donde pega (más grande en el remate y
  el crítico), gris si lo bloquean o lo desvían, blanco grande en el parry y rojizo al recibir un golpe. En estaño,
  en vez de rayos, una burbuja que se abre (borde difuso y bruma, ~0,3 s, un 70 % más sutil que la primera versión), al usar y dorada sobre el marcado: a pedido de Gabi, los destellos de golpe no van con la percepción.
- 2026-12-10 — Gabi — Primera parte mergeada en develop (`67fac2a`): Embestida, contorno del peltre (Furia, avivar,
  quemar), chispazos de poderes y golpes y burbuja de estaño. Checks `peltre estaño golpe acero anim skin coins steel` OK.
  La tarea sigue abierta: faltan `pewter_dash`, `pewter_riposte`, `pewter_postpone` y el contador de `pewter_frenzy`.
- 2026-12-10 — Gabi — Paso de peltre: la silueta naranja del cuerpo, quieta donde arrancó, 0,2 s (`aura.ghost`: la
  pose de ese cuadro horneada, encima de todo). Frenesí: ya no prende el contorno; lleva bruma de peltre en las manos que
  va de 10 % a 70 % de nitidez con 6 golpes seguidos (+10 % por golpe, sigue a `frenzyStacks`), y cada golpe hace la
  silueta naranja, más grande y fuerte con cada golpe seguido, con su chispazo. Postergar no se ve con `?test`: ahí la
  vida es fija y no entra daño; para probarlo, sin `?test` y con `?hostiles`.
- 2026-12-11 — Fabri — Lo tuyo se juntó con F34 en `vfx.js`. El contorno leía `pewter.furious`, que se fue con L79: ahora lee `frenzyOn`, así que sale con el
  Frenesí, y se apaga con Desvanecerse. La burbuja del marcado queda sobre la Marca nueva de LF8. Paso, Contragolpe, Postergar y Frenesí tienen
  un efecto provisional (FG3). Mi parte (LF6) ya está en `develop`.
- 2026-12-11 — Lucho — Revisión: Fabri y la Embestida: GL2 (hecha) emite `impact` con el punto y el evento `chargeBreak` cuando rompe algo; el efecto de choque puede engancharse ahí en vez de mirar por su cuenta (ver GL2). Los provisionales de Paso, Contragolpe, Postergar y Frenesí se cierran acá.
- 2026-12-11 — Gabi — En `develop`: Paso (silueta naranja de 0,2 s) y Frenesí (bruma en las manos del 10 % al 70 % en 6 golpes
  y la silueta naranja que crece en cada golpe; el contorno ya no se prende en Frenesí). Reemplazan los provisionales de
  F34 (`dash` y `frenzy` de partículas). Postergar sigue con el provisional de F34 y el Contragolpe con el de develop:
  son lo que falta de esta tarea. `mistPuff` (bruma de shader, para lo que se mueve a mano) vuelve a `vfx.js` junto a la
  de partículas.
- 2026-12-11 — Gabi — Cambios pedidos probándolo en la sala `?sala=efectos-listos` (aprobados por Gabi el 2026-12-11): el contorno del peltre, un
  30 % menos visible (`aura.js`, `LAYERS`); el Frenesí forma un puño de bruma alrededor de cada mano (cuatro nudillos,
  palma y pulgar, orientado con el antebrazo), suelto al principio y apretado a los 6 golpes, del 10 % al 70 % como antes
  (`frenzyMist`, `FIST`); a los 6, una onda de choque roja de 0,2 s (`frenzyPeak`, `crash.shock`). En la web todavía no
  hay armas: cuando las haya, la bruma toma la forma de la hoja. Probados en la sala de LG4 y commiteados en esta rama.
- 2026-12-12 — Gabi — Aprobado y mergeado a develop (junto con LG4 a LG11). Sin chequeos de la regla 15: Gabi pidió mergear solo con el build y las pruebas cortas del laboratorio. Las salas de prueba (`?sala=prueba-1`, `prueba-2`, `prueba-estano`, `prueba-cinc`, `prueba-laton`, `prueba-cobre`, `prueba-bronce`) quedan en develop por ahora, por decisión de Gabi (excepción a la regla 21). Para Lucho: GL4 (la Lluvia) y GL5 (lo que se tocó de su lógica). Para Fabri: GF3.
