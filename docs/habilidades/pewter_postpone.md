---
id: pewter_postpone
nombre: Postergar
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
# Postergar (`pewter_postpone`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

5 s sin perder vida; después se paga en cuotas. Si lo acumulado te matara, se corta y quedás con 1 de vida.

## Qué adapta

`pewter_last_stand`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L79. Gesto: LF6. VFX: LG5. Integración: la crea quien cierre la tercera parte.
- Estado: próximamente (bloqueada en el árbol hasta que L79 la implemente; ahí se saca de `SOON` en `skill-tree.js`).
