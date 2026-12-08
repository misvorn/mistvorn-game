---
id: brass_yield
nombre: Rendición
metal: latón
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica:
gesto: F18
vfx:
integración:
---
# Rendición (`brass_yield`)

## Qué hacía en Godot

> Un toque apuntando a un enemigo con menos del 30 % de vida: se rinde. Suelta el arma y su botín, y te da la mitad de su experiencia sin morir. Los jefes no se rinden.
> Recarga: 20 s.

## Antecedente en la rama `godot`

- Árbol: nace de `brass_dishearten`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `brass_yield` → `["spell_simple_enter", 0.0, 1.0, 0.8, 0.7]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_YIELD_HEALTH = 0.3`
  - `BRASS_YIELD_XP = 0.5`
  - `BRASS_YIELD_COOLDOWN = 20.0`

## En la web

Sí (L36, `src/allomancy/brass-skills.js`). Un toque al NPC de la mira con menos del 30 % de vida: se rinde (`npc.yieldTo`), suelta el arma y su botín y te da la mitad de su experiencia sin caer. Recarga 20 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L36 | hecha |
| Gesto (F) | F18 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
