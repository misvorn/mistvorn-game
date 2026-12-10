---
id: copper_mirror
nombre: Espejo mental
metal: cobre
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L81
gesto: LF8
vfx: LG8
integración:
estado: próximamente
---
# Espejo mental (`copper_mirror`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Inmune a las emociones unos segundos y las devolvés.

## Qué adapta

`copper_closed_mind`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L81. Gesto: LF8. VFX: LG8. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L81 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
