---
id: zinc_burst
nombre: Estallido
metal: cinc
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L83
gesto: LF7
vfx: LG7
integración:
estado: hecho
---
# Estallido (`zinc_burst`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Con 3 cargas de cinc (solo cinc) en un enemigo, explota en área.

## Qué adapta

—. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L83. Gesto: LF7. VFX: LG7. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L83; `src/allomancy/zinc-skills.js`).
