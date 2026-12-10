---
id: zinc_fury
nombre: Ira
metal: cinc
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F17
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Ira (`zinc_fury`)

## Qué hacía en Godot

> Un toque apuntando a un NPC: lo enardecés 10 s. Ataca más seguido, no retrocede y recibe un 25 % más de daño. Si mientras dura mata a otro NPC, te llevás el 50 % de la experiencia de esa muerte.
> Quien quema cobre lo resiste.
> Recarga: 12 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `zinc_fury` → `["angry_point_mx", 0.05, 0.45, 0.2]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_FURY_TIME = 10.0`
  - `ZINC_FURY_COOLDOWN = 12.0`
  - `ZINC_FURY_XP = 0.5`
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Un toque al NPC de la mira (25 m): enardecido 10 s (+15 % por nivel); si mata a otro NPC, te llevás el 50 % de la experiencia (`npc.shareXp`). Con Contagio, pasa a los que están a 6 m con la mitad. Quien quema cobre lo resiste. Recarga 12 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
