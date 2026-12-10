---
id: copper_ghost
nombre: Fantasma
metal: cobre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica:
gesto: F19
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Fantasma (`copper_ghost`)

## Qué hacía en Godot

> Un toque: 10 s en que ningún NPC te ve; pasás entre guardias y koloss. Atacar lo termina, y ese golpe es un crítico (doble de daño).
> Recarga: 60 s.

## Antecedente en la rama `godot`

- Árbol: nace de `copper_ambush` y `copper_closed_mind`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `burn_focus` → `["mage_soell_cast_6", 0.1, 0.45, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_GHOST_TIME = 10.0`
  - `COPPER_GHOST_COOLDOWN = 60.0`
  - `COPPER_GHOST_STRIKE = 2.0` — crítico

## En la web

Sí (L37, `src/allomancy/copper-skills.js`). Un toque: 10 s en que ningún NPC te ve (`PLAYER_AURA.concealment` 0) y los de 35 m te siguen perdiendo; tu golpe lo termina y es un crítico (×2). Recarga 60 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L37 | hecha |
| Gesto (F) | F19 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
