---
id: pewter_frenzy
nombre: Frenesí
metal: peltre
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L79
gesto: LF6
vfx: LG5
integración:
estado: próximamente
---
# Frenesí (`pewter_frenzy`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Cada golpe seguido suma velocidad de ataque.

## Qué adapta

`pewter_fury`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L79. Gesto: LF6. VFX: LG5. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L79 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
