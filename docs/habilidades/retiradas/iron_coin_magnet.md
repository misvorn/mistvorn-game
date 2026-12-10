---
id: iron_coin_magnet
nombre: Imán de monedas
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 2
lógica: L32
gesto: F14
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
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

Sí (L32, `src/allomancy/iron-skills.js`). Un toque: las monedas a 15 m en el abanico hacia la mira (cantidad y ángulo crecen con el nivel) vuelan hacia vos 2,5 s y se guardan al tocarte. Con el Campo magnético puesto vienen todas, se juntan contra el campo y rebotan hacia afuera (34 m/s); el campo se rompe en una onda de choque (20 de daño, empujón 16).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L32 | hecha |
| Gesto (F) | F14 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
