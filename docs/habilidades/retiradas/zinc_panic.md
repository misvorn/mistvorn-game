---
id: zinc_panic
nombre: Pánico
metal: cinc
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica:
gesto: F17
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Pánico (`zinc_panic`)

## Qué hacía en Godot

> Un toque apuntando a un NPC: suelta la guardia y huye de vos 8 s. Si es un guardia, abandona su puesto. Los que están cerca y lo ven huir se asustan con la mitad.
> Recarga: 20 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: clave `zinc_panic` → `["magic_pull_clap_mx", 0.4, 0.75, 0.6]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_PANIC_TIME = 8.0`
  - `ZINC_PANIC_COOLDOWN = 20.0`
  - `ZINC_PANIC_SEEN = 8.0` — los que están a esta distancia y lo ven huir se asustan con la mitad
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Un toque al NPC de la mira (25 m): huye 8 s (`npc.panic`); los que están a 8 m lo ven y huyen la mitad. Con Contagio, también a 6 m. Recarga 20 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
