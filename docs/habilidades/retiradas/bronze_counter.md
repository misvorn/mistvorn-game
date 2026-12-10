---
id: bronze_counter
nombre: Contrapulso
metal: bronce
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica:
gesto: F20
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Contrapulso (`bronze_counter`)

## Qué hacía en Godot

> Un toque: una onda que les apaga todos los metales durante 4 s a los alománticos enemigos a 12 m. Se quedan sin poderes y trastabillan.
> Recarga: 60 s.

## Antecedente en la rama `godot`

- Árbol: nace de `bronze_rhythm` y `bronze_resonance`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `mass_yank` → `["magic_pull_blast_mx", 0.15, 0.52, 0.48]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRONZE_COUNTER_TIME = 4.0`
  - `BRONZE_COUNTER_RADIUS = 12.0`
  - `BRONZE_COUNTER_COOLDOWN = 60.0`

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Un toque: a los alománticos a 12 m (no tu domado) se les apagan todos los metales 4 s (+15 % por nivel) y trastabillan 0,4 s. Recarga 60 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
