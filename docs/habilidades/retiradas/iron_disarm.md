---
id: iron_disarm
nombre: Desarme
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica: L32
gesto: F14
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Desarme (`iron_disarm`)

## Qué hacía en Godot

> Un toque apuntando a un enemigo con arma metálica: el arma sale despedida y cae al piso a mitad de camino entre él y tú; durante 8 s ese enemigo pega un 70 % menos. Con hierro puedes tirar del arma que cayó.
> Recarga: 8 s.

## Antecedente en la rama `godot`

- Árbol: nace de `iron_drag`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `disarm` → `["rope_pull_mx", 0.17, 0.32, 0.28]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `DISARM_COOLDOWN = 8.0`
  - `DISARM_SECONDS = 8.0`

## En la web

Sí (L32, `src/allomancy/iron-skills.js`). Un toque: al enemigo armado bajo la mira se le cae el arma 8 s (sale volando hasta la mitad del camino; el arma caída es de prueba). Como en Godot, el soldado desarmado sigue pegando igual: lo que cambia es `isArmed()`. Recarga 8 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L32 | hecha |
| Gesto (F) | F14 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
