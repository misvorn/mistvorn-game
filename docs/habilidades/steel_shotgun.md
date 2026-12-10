---
id: steel_shotgun
nombre: Escopetazo de monedas
metal: acero
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L76
gesto: LF5
vfx: LG4
integración:
estado: próximamente
---
# Escopetazo de monedas (`steel_shotgun`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

5 monedas en abanico angosto, corto alcance (unos 8 m), empujón corto al enemigo.

## Qué adapta

`steel_spear`, `steel_coin_burst`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L76. Gesto: LF5. VFX: LG4. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L76 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
