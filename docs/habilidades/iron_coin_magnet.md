---
id: iron_coin_magnet
nombre: Imán de monedas
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 2
lógica:
gesto: F14
vfx:
integración:
---
# Imán de monedas (`iron_coin_magnet`)

## Qué hacía en Godot

> Atrae las monedas sueltas cercanas hacia donde apunta el ratón; vuelan hacia ti y se guardan al tocarte, sin hacerte daño.
> Con cada nivel atrae más monedas y el cono se abre, hasta atraer todas las de alrededor.
> Monedas por nivel: %s.
> (Los %d se llenan con las constantes de abajo; ver `tooltip_parts`.)

## Antecedente en la rama `godot`

- Árbol: nace de `iron_pull`. Se desbloqueaba con el metal en nivel 2 (`legacy_level`).
- Gesto: clave `coin_magnet` → `["mage_soell_cast_7", 0.3, 0.9, 0.55]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `FAN_MIN_LEVEL = 2` — el imán de hierro
  - `FAN_RADIAL_LEVEL = 15`
  - `FAN_MIN_ANGLE = 0.5236` — 30°
  - `FAN_MAX_ANGLE = 5.7596` — 330°

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F14 | `mage_soell_cast_7` 0.3-0.9, golpe 0.55 (como Godot); falta probar |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
