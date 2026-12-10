---
id: bronze_reserves
nombre: Leer reservas
metal: bronce
tipo: pasiva
alcance: activa (plan v2)
nivel_godot: —
lógica: L82
gesto: LF8
vfx: LG9
integración:
estado: hecho
---
# Leer reservas (`bronze_reserves`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Ves cuánto metal le queda a un alomántico enemigo y cuándo se le acaba.

## Qué adapta

`bronze_rhythm`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L82. Gesto: LF8. VFX: LG9. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L82; `src/allomancy/bronze-skills.js`).
