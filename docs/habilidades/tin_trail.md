---
id: tin_trail
nombre: Rastro
metal: estaño
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L80
gesto: LF8
vfx: LG6
integración:
estado: próximamente
---
# Rastro (`tin_trail`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

De los 3 enemigos más cercanos ves 10 pasos del pasado y 10 del futuro (su patrulla) como un halo de bruma de estaño que se difumina del pasado al futuro.

## Qué adapta

`tin_ear`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L80. Gesto: LF8. VFX: LG6. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L80 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
