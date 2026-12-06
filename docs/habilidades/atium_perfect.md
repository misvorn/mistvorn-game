---
id: atium_perfect
nombre: Esquiva perfecta
metal: atium
tipo: pasiva
alcance: pausada
nivel_godot: 4
lógica:
gesto:
vfx:
integración:
---
# Esquiva perfecta (`atium_perfect`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Pasiva: cuando el atium te hace esquivar un golpe, el mundo se frena 1 s y tu próximo golpe (en 3 s) es crítico.
> La cámara lenta, solo jugando solo. Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de `atium_shadows`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_PERFECT_SLOW = 0.3`
  - `ATIUM_PERFECT_TIME = 1.0`
  - `ATIUM_PERFECT_CRIT_WINDOW = 3.0`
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
