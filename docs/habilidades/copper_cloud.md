---
id: copper_cloud
nombre: Nube de cobre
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
# Nube de cobre (`copper_cloud`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Humo de 10 s, varias a la vez, gasta cobre mientras exista, recarga 8 s. Vos la ves como arena en el aire, los aliados ven siluetas, los enemigos ven humo y se desorientan.

## Qué adapta

`copper_shared`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L81. Gesto: LF8. VFX: LG8. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L81 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
