---
id: steel_spear
nombre: Lanza de acero
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica: L31
gesto: F13
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Lanza de acero (`steel_spear`)

## Qué hacía en Godot

> Gasta %d monedas en un solo proyectil muy veloz y pesado que sale hacia donde apuntas, atraviesa hasta 4 enemigos y pega muy fuerte, lanzándolos lejos.
> Recarga: %d s.
> (Los %d se llenan con las constantes de abajo; ver `tooltip_parts`.)

## Antecedente en la rama `godot`

- Árbol: nace de `steel_coin_burst`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `spear` → `["mage_soell_cast_3", 0.1, 0.6, 0.27]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `SPEAR_COST = 5`
  - `SPEAR_SPEED = 60.0`
  - `SPEAR_COOLDOWN = 4.0`

## En la web

Sí (L31, `src/allomancy/steel-skills.js`). Se apunta: al soltar (a los 0,51 s del gesto), 5 monedas en un proyectil a 60 m/s, derecho, que atraviesa hasta 4 y pega 45 con un empujón de 30; dura 3 s. Recarga 4 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L31 | hecha |
| Gesto (F) | F13 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
