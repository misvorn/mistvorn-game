---
id: zinc_discord
nombre: Discordia
metal: cinc
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L83
gesto: LF7
vfx: LG7
integración:
estado: próximamente
---
# Discordia (`zinc_discord`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Un toque: barra de 3 s sobre el enemigo (se cancela si lo perdés de vista o te aturden); 10 s de control. Sin otro enemigo cerca, se queda quieto. Deja 1 carga.

## Qué adapta

`zinc_tame`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L83. Gesto: LF7. VFX: LG7. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L83 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
