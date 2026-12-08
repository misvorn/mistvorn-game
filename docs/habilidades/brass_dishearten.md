---
id: brass_dishearten
nombre: Desaliento
metal: latón
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica:
gesto: F18
vfx:
integración:
---
# Desaliento (`brass_dishearten`)

## Qué hacía en Godot

> Un toque apuntando a un NPC: pierde las ganas de pelear 10 s. Pega un 40 % menos, se mueve más lento y no bloquea ni esquiva.
> Recarga: 15 s.

## Antecedente en la rama `godot`

- Árbol: nace de `brass_calm`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: clave `brass_dishearten` → `["Grip_and_Throw_Down", 0.45, 0.9, 0.78, 1.3]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_DISHEARTEN_TIME = 10.0`
  - `BRASS_DISHEARTEN_COOLDOWN = 15.0`

## En la web

Sí (L36, `src/allomancy/brass-skills.js`). Un toque al NPC de la mira (25 m): 10 s pegando un 40 % menos y más lento (`npc.dishearten`). Recarga 15 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L36 | hecha |
| Gesto (F) | F18 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
