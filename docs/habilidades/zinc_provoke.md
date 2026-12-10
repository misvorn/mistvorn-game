---
id: zinc_provoke
nombre: Provocar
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
# Provocar (`zinc_provoke`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Enardece a los cercanos: te atacan a vos. Deja 1 carga de cinc.

## Qué adapta

`zinc_fury`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L83. Gesto: LF7. VFX: LG7. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L83 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
