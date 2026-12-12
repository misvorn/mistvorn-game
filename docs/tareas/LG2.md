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

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del plan para H2 y la limpieza.
- 2026-12-12 — Gabi — FG2 ya está en develop: el koloss tiene zona en el piso, su golpe como nube de polvo y la explosión del golpe al piso. Falta revisar acá el resto de su visual.
