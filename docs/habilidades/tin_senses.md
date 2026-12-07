---
id: tin_senses
nombre: Sentidos agudos
metal: estaño
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F16
vfx:
integración:
---
# Sentidos agudos (`tin_senses`)

## Qué hacía en Godot

> Pasiva: con estaño quemando ves más lejos y mejor en la bruma y la noche, y te recuperas antes de un golpe (más aún avivando). Es lo que hace el estaño desde el principio.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - (ninguna propia)

## En la web

Sentidos del estaño en `src/allomancy/senses.js`.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F16 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
