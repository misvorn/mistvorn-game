---
id: bronze_pulse
nombre: Pulso
metal: bronce
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F20
vfx:
integración:
---
# Pulso (`bronze_pulse`)

## Qué hacía en Godot

> Un toque: una onda de 40 m. Durante 6 s ves a cada alomántico que quema metales a través de las paredes, con lo que quema arriba de la cabeza (aunque no quemes bronce).
> Quemando bronce, además, sentís sus pulsos y lees sus metales de cerca. A los que están en una nube de cobre no los sentís.
> Recarga: 12 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `field` → `["mage_soell_cast_1", 0.2, 0.65, 0.5]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRONZE_PULSE_TIME = 6.0`
  - `BRONZE_PULSE_RANGE = 40.0`
  - `BRONZE_PULSE_COOLDOWN = 12.0`

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Un toque: 6 s (+15 % por nivel) en que ves, a 40 m y a través de las paredes, lo que quema cada alomántico ("◆ Bronce" arriba de la cabeza), aunque no quemes bronce; a los que están en una nube de cobre, no. Quemando bronce, de cerca (el alcance del bronce), lo ves siempre, sin el ◆. Recarga 12 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
