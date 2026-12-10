---
id: bronze_warning
nombre: Sentir el golpe
metal: bronce
tipo: pasiva
alcance: activa (plan v2)
nivel_godot: —
lógica: L82
gesto: LF8
vfx: LG9
integración:
estado: próximamente
---
# Sentir el golpe (`bronze_warning`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

Una flecha en pantalla marca desde dónde te atacan si viene de más de 20 m; color del metal del ataque o color propio para los sin metal.

## Qué adapta

`bronze_foresee`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L82. Gesto: LF8. VFX: LG9. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L82 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
