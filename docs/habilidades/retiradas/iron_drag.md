---
id: iron_drag
nombre: Arrastre
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica: L32
gesto: F14
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Arrastre (`iron_drag`)

## Qué hacía en Godot

> Un toque apuntando a un enemigo que lleve metal: lo arrastra hacia ti durante 1,5 s a 16 m/s y, al llegar a unos 2 m, queda aturdido 1 s. Necesita línea de visión.
> Solo arrastra a quien pese hasta tu poder de tirón (sube con los niveles del Tirón básico).
> Recarga: 6 s.

## Antecedente en la rama `godot`

- Árbol: nace de `iron_pull`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: clave `iron_drag` → `["rope_pull_mx", 0.15, 0.52, 0.30]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `DRAG_COOLDOWN = 6.0`

## En la web

Sí (L32, `src/allomancy/iron-skills.js`). Un toque: el enemigo con metal bajo la mira (que pese hasta tu poder de tirón y a la vista) viene hacia vos 1,5 s a 16 m/s y, a 2 m, queda aturdido 1 s. Como en la web los NPC no chocan con el jugador, al llegar se lo frena contra tu cuerpo (en Godot lo frenaba la colisión). Recarga 6 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L32 | hecha |
| Gesto (F) | F14 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
