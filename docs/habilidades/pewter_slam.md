---
id: pewter_slam
nombre: Martillazo
metal: peltre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica:
gesto: F15
vfx:
integración:
---
# Martillazo (`pewter_slam`)

## Qué hacía en Godot

> Un toque en el suelo: golpeas la tierra con una onda de choque de 6 m que daña, empuja y aturde 1,2 s a todos los que te rodean.
> Recarga: 12 s.

## Antecedente en la rama `godot`

- Árbol: nace de `pewter_strike`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: Sin gesto de poder: usa el clip de aterrizaje (`rig.play_land`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `SLAM_COOLDOWN = 12.0`
  - `SLAM_RADIUS = 6.0`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F15 | `Charged_Ground_Slam` 0.1-0.95, golpe 0.55 (como Godot); falta probar |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
