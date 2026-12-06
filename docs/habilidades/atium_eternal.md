---
id: atium_eternal
nombre: Momento eterno
metal: atium
tipo: activa
alcance: pausada
nivel_godot: 20
lógica:
gesto:
vfx:
integración:
---
# Momento eterno (`atium_eternal`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Un toque: 6 s con el mundo al 15 % de velocidad mientras vos te movés normal; cada golpe es crítico. Aviva el atium todo el tiempo: lo gasta muy rápido.
> Con otros jugadores el tiempo no se frena (solo los críticos). Recarga: 90 s. Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de `atium_disarm` y `atium_read`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `burn_focus` → `["mage_soell_cast_6", 0.1, 0.45, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_ETERNAL_TIME = 6.0`
  - `ATIUM_ETERNAL_SLOW = 0.15`
  - `ATIUM_ETERNAL_COOLDOWN = 90.0`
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
