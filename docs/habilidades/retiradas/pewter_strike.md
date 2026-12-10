---
id: pewter_strike
nombre: Golpe reforzado
metal: peltre
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 8
lógica: L33
gesto: F15
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Golpe reforzado (`pewter_strike`)

## Qué hacía en Godot

> Pasiva: con peltre pegas más fuerte y más rápido: +75 % de daño y más empuje cuerpo a cuerpo; avivando, más aún.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - (ninguna propia)

## En la web

Sí (L33, `src/allomancy/pewter-skills.js`, pasiva). Con peltre (fuerza p, 0 sin la pasiva), el cuerpo a cuerpo (`melee.js`) dura 1/(1 + 0,5 p), pega × (1 + 0,75 p) y empuja × (1 + p).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L33 | hecha |
| Gesto (F) | F15 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
