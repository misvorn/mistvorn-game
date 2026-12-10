---
id: iron_swing
nombre: Ancla de vuelo
metal: hierro
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L78
gesto: LF5
vfx: LG4
integración:
estado: hecho
---
# Ancla de vuelo (`iron_swing`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Te anclás a algo fijo, mantenés el tirón y conservás el impulso; al soltar salís disparado.

## Qué adapta

`iron_drag`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L78. Gesto: LF5. VFX: LG4. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L78 la implementó y la sacó de `SOON`; `src/allomancy/iron-skills.js`).
