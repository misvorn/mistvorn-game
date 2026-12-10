---
id: copper_step
nombre: Paso de humo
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
# Paso de humo (`copper_step`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Un dash que deja una estela de cobre 5 s; adentro vos y el grupo limpian debuffs y recuperan reserva de metal.

## Qué adapta

`copper_ghost`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L81. Gesto: LF8. VFX: LG8. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L81 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
