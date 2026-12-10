---
id: tin_read
nombre: Lectura de combate
metal: estaño
tipo: pasiva
alcance: activa (plan v2)
nivel_godot: —
lógica: L80
gesto: LF8
vfx: LG6
integración:
estado: hecho
---
# Lectura de combate (`tin_read`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Con estaño encendido, el ataque enemigo se marca antes de salir; esquivar justo da un haste (velocidad de movimiento o agilidad). El tiempo no se frena.

## Qué adapta

`tin_focus`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L80. Gesto: LF8. VFX: LG6. Integración: la crea quien cierre la tercera parte.
- Estado: hecho (L80 la implementó y la sacó de `SOON`; `src/allomancy/tin-skills.js`).
