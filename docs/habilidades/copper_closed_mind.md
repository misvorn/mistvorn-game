---
id: copper_closed_mind
nombre: Mente cerrada
metal: cobre
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 16
lógica:
gesto: F19
vfx:
integración:
---
# Mente cerrada (`copper_closed_mind`)

## Qué hacía en Godot

> Pasiva, aunque no quemes cobre: lo que te hagan Aplacadores y Encendedores te dura la mitad, y el Aplacar del Lord Legislador te saca la mitad de aliento.

## Antecedente en la rama `godot`

- Árbol: nace de `copper_shared`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_CLOSED_MIND = 0.5`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F19 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
