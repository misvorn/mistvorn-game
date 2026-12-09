---
id: FL1
dueño: Lucho
tipo: lógica
prioridad: baja
estado: hecho
relacionadas: [F9, L20]
---
## Qué hay que hacer
Como en Godot: una voltereta antes de que el frasco llegue a la boca cancela el trago y no gasta el frasco
(`src/character/vials.js`, `vials.drinking`). El gesto ya contempla el corte: si termina antes de los 0,5 s, el frasco
vuelve al cinturón (`sip` en `src/character/skin.js`); falta que la lógica lo corte y que el gesto se suelte.

## Cuándo está hecha
Beber y rodar enseguida no gasta el frasco ni recupera metal.

## Notas
- 2026-12-07 — Fabri — Creada al cerrar F9.
- 2026-12-08 — Lucho — Rodar antes de los 0,5 s corta el trago (`vials.cancel()`, evento `cancel`, `player.dropGesture('drink')`); chequeo en `progreso`. Solo la voltereta (en Godot también salto, paso al costado y dash: no pedido). Hecha y aprobada por Lucho.
