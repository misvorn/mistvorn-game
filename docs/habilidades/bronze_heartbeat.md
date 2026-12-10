---
id: bronze_heartbeat
nombre: Latido compartido
metal: bronce
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L82
gesto: LF8
vfx: LG9
integración:
estado: próximamente
---
# Latido compartido (`bronze_heartbeat`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Los aliados ven lo que reconociste, 60 s.

## Qué adapta

—. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L82. Gesto: LF8. VFX: LG9. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L82 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
