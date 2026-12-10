---
id: bronze_hunt
nombre: Cazar
metal: bronce
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica:
gesto: F20
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Cazar (`bronze_hunt`)

## Qué hacía en Godot

> Un toque: durante 20 s rompe las nubes de cobre a 15 m (los Humeadores no pueden quemar cobre y ves a los que tapaban) y todos los alománticos a 60 m aparecen en la brújula y en el mapa.
> Recarga: 40 s.

## Antecedente en la rama `godot`

- Árbol: nace de `bronze_pulse`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `extreme_senses` → `["looking_around_mx", 0.05, 0.85, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRONZE_HUNT_TIME = 20.0`
  - `BRONZE_HUNT_RADIUS = 15.0` — las nubes de cobre que rompe
  - `BRONZE_HUNT_RANGE = 60.0` — los que muestra en la brújula y el mapa
  - `BRONZE_HUNT_COOLDOWN = 40.0`

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Un toque: 20 s (+15 % por nivel); a los alománticos a 15 m se les apaga el cobre (`allomancy.drain`) y los de 60 m salen como puntos del color del bronce en la brújula y el minimapa (`city-map.js` marks). Recarga 40 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
