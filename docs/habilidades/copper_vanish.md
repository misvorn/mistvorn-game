---
id: copper_vanish
nombre: Desvanecerse
metal: cobre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F19
vfx:
integración:
---
# Desvanecerse (`copper_vanish`)

## Qué hacía en Godot

> Un toque: los que te tenían de objetivo (hasta 35 m) te pierden 4 s y se quedan buscando. Tu próximo golpe es a traición: +50 % de daño.
> Quemando cobre, además, el bronce no te detecta y el cinc y el latón ajenos no te hacen nada.
> Recarga: 20 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `burn_focus` → `["mage_soell_cast_6", 0.1, 0.45, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_VANISH_TIME = 4.0`
  - `COPPER_VANISH_RADIUS = 35.0`
  - `COPPER_VANISH_COOLDOWN = 20.0`

## En la web

Sí (L37, `src/allomancy/copper-skills.js`). Un toque: los NPC a 35 m te pierden 4 s (+15 % por nivel) y se quedan buscando (`npc.loseTrack`); tu próximo golpe, hasta 2 s después, es a traición (+50 %). Recarga 20 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L37 | hecha |
| Gesto (F) | F19 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
