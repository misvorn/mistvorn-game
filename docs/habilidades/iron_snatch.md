---
id: iron_snatch
nombre: Arrebatar
metal: hierro
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L77
gesto: LF5
vfx: LG4
integración:
estado: hecho
---
# Arrebatar (`iron_snatch`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Le sacás el arma metálica de la mano; con un empuje de acero se la devolvés.

## Qué adapta

`iron_disarm`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L77. Gesto: LF5. VFX: LG4. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L77 la implementó y la sacó de `SOON`).
- Lógica: `src/allomancy/iron-skills.js`.
