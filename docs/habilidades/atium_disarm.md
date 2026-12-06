---
id: atium_disarm
nombre: Desarme
metal: atium
tipo: pasiva
alcance: pausada
nivel_godot: 8
lógica:
gesto:
vfx:
integración:
---
# Desarme (`atium_disarm`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Pasiva: cuando el atium te hace esquivar un golpe, le sacás el arma al que te atacó: 4 s peleando a puños.
> Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de `atium_perfect`. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_DISARM_TIME = 4.0`
  - `ATIUM_COST = 2`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | | pendiente |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
