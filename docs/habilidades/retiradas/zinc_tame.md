---
id: zinc_tame
nombre: Domar
metal: cinc
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica:
gesto: F17
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Domar (`zinc_tame`)

## Qué hacía en Godot

> Un toque apuntando a un NPC común: te sigue y pelea por vos 45 s. Los fuertes duran menos y los jefes no se dejan. Mientras está domado, toda la experiencia de lo que mate es tuya.
> Solo uno a la vez: domar a otro suelta al anterior.
> Recarga: 40 s.

## Antecedente en la rama `godot`

- Árbol: nace de `zinc_greed`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `zinc_tame` → `["reaching_out_mx", 0.2, 0.9, 0.7]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_TAME_TIME = 45.0`
  - `ZINC_TAME_COOLDOWN = 40.0`
  - `ZINC_TAME_STRONG = 0.45` — los fuertes (más de 100 de vida) duran esta fracción
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Un toque al NPC de la mira (25 m): te sigue y pelea por vos 45 s (los de más de 100 de vida, el 45 %); la experiencia de lo que mate es tuya. Domar a otro suelta al anterior. Recarga 40 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
