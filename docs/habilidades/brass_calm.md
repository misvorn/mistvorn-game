---
id: brass_calm
nombre: Aplacar
metal: latón
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F18
vfx:
integración:
---
# Aplacar (`brass_calm`)

## Qué hacía en Godot

> Un toque apuntando a un NPC: deja de atacarte y se olvida de vos 10 s. Un golpe tuyo lo despierta.
> Quien quema cobre lo resiste.
> Recarga: 12 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `brass_calm` → `["reaching_out_mx", 0.2, 0.8, 0.6]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_CALM_TIME = 10.0`
  - `BRASS_CALM_COOLDOWN = 12.0`

## En la web

Sí (L36, `src/allomancy/brass-skills.js`). Un toque al NPC de la mira (25 m): deja de atacarte 10 s (+15 % por nivel, `npc.soothe`); un golpe tuyo lo despierta. Quien quema cobre lo resiste. Recarga 12 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L36 | hecha |
| Gesto (F) | F18 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
