---
id: LG2
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L51, LF2]
---
## Qué hay que hacer
Cuerpo y señales del koloss de L51: malla o placeholder legible (piel azulada, tamaño), y la señal de sus ataques (la
zona del golpe en área antes de que pegue, el impacto en el piso). Antecedente: `tools/koloss/make_koloss_glb.js` y el
koloss de Godot. Contrato: eventos de ataque de L51; sin entrada, destello genérico.

## Cuándo está hecha
Con `?koloss=1` el koloss se distingue de un soldado y su golpe en área se ve venir. Gabi la aprueba jugando.

## Tickets
- [x] 1. Cuerpo: los modelos de Meshy de la rama `godot` (`assets/meshy/KolossJoven.glb`, 1,5 m, y `KolossAdulto.glb`, 3 m) sobre el monigote, que sigue poniendo los gestos (LF2). (Aprobado por Gabi el 2026-12-13, con el rojo de los golpes más fuerte, el piso roto según el material y los efectos que se doblan con el piso.)
- [x] 2. Furia (por debajo del 40 % de vida). (Aprobado por Gabi el 2026-12-14.)
- [ ] 3. Quedó abierto después de pegar (recibe ×1,5).
- [ ] 4. Pisadas.
- [ ] 5. Caída al morir.
- [ ] 6. Golpe de frente y golpe al piso: confirmar con el cuerpo nuevo (hechos en FG2).

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del plan para H2 y la limpieza.
- 2026-12-12 — Gabi — FG2 ya está en develop: el koloss tiene zona en el piso, su golpe como nube de polvo y la explosión del golpe al piso. Falta revisar acá el resto de su visual.
- 2026-12-12 — Gabi — Empezada. Hoy el koloss es el monigote marrón estirado. En `godot` hay tres modelos; `assets/koloss/Koloss.glb` no tiene origen anotado, no se usa.
- 2026-12-12 — Gabi — Ticket 1 (cuerpo), a prueba: hasta 2,2 m el joven y de ahí para arriba el adulto, sin arma. `koloss-skin.js` (nuevo) pone el modelo encima del
  monigote y copia sus articulaciones: los gestos de LF2, la lógica y los golpes no cambian. Piel más azul y rajaduras más rojas con la edad. Tirado, baja hasta apoyar
  el lomo. Los `.glb` (0,9 MB cada uno) los arma `tools/pack-koloss.mjs` con los de `godot`. Los efectos que copian el cuerpo (enardecido, Discordia, pulsos del bronce)
  usan la piel si hay (`man.body`, `bodyMeshes` en `vfx.js`). Costo con seis koloss: menos de 1 ms por cuadro contra los monigotes, en el laboratorio.
  Pendiente de Fabri, si se quiere espadón: gestos con arma (hay tres espadones en `godot`).
- 2026-12-13 — Gabi — Pidió más intensidad en el rojo de los golpes del koloss: zona del piso unas 3 veces más fuerte (5 el aplastón) y de un rojo más puro, solo en él
  (`ZONE_POWER`, `KOLOSS_RED` en `vfx.js`). La de los guardias no cambia. A prueba.
- 2026-12-13 — Gabi — Con estaño el koloss se veía entero blanco y de noche el borde era muy fuerte. El estaño pintaba el cuerpo parejo (en un palito se lee como contorno, en un
  cuerpo no): ahora, si lleva piel, va solo en el contorno (`userData.sense`, una línea en `senses.js`; los monigotes igual que antes). Borde nocturno, un tercio.
- 2026-12-13 — Gabi — La zona roja (koloss y guardias) y las grietas del golpe al piso se doblan con lo que haya debajo: rampas, escalones, terreno (`drapeZone`, `floorUnder` en `vfx.js`).
- 2026-12-13 — Gabi — Pidió que el piso roto del golpe fuera realista, con los colores del piso y distinto según el material. `ground-break.js` (nuevo) reemplaza las líneas negras:
  multiplica el color de lo que ya está pintado y rompe las mismas piezas que dibuja `paint.js` (adoquines hundidos, tablas partidas, tejas que faltan, tierra hundida), más pedazos
  levantados con la pintura del piso. Dura 10 s y se cierra. El polvo y los cascotes toman su color. `controller.js`: `cast` ahora devuelve `mat` (de qué es la cara).
  La casa rompible se raja y larga polvo, pero no se rompe: es lógica, GL10 para Lucho.
- 2026-12-13 — Gabi — Ticket 2 (furia), a prueba. Al enfurecerse se encienden las rajaduras de golpe, sale una onda de polvo de los pies y tiembla un poco; después laten como un corazón
  (1,1 a 2,3 por segundo, más rápido cuanta menos vida), con vapor rojizo en hombros y espalda. Su golpe al piso deja las grietas al rojo 1,3 s. Al morir se apagan en 1,4 s.
  Todo adentro de la piel, para no confundirlo con el enardecido del cinc. `rage()` en `vfx.js`, `userData.rage` en `koloss-skin.js`. `?furia`: arrancan a un golpe de enfurecerse. Falta el rugido: GF5 (Fabri).
