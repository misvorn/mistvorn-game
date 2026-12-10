---
id: brass_relief
nombre: Alivio
metal: latón
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L84
gesto: LF7
vfx: LG7
integración:
estado: hecho
---
# Alivio (`brass_relief`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Limpia las emociones y los debuffs de emoción en vos y en el grupo.

## Qué adapta

`brass_quiet`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L84. Gesto: LF7. VFX: LG7. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L84; `src/allomancy/brass-skills.js`).
