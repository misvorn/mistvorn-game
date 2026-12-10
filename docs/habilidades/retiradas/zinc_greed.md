---
id: zinc_greed
nombre: Avaricia
metal: cinc
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto: F17
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Avaricia (`zinc_greed`)

## Qué hacía en Godot

> Un toque: lanzás una moneda adonde apuntás y los NPC a 12 m de ella van a buscarla, sin hacerte caso, durante 6 s. Los guardias dejan su puesto. Sirve de señuelo y combina con el acero.
> Cuesta una moneda. Recarga: 18 s.

## Antecedente en la rama `godot`

- Árbol: nace de `zinc_panic`. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: clave `zinc_greed` → `["Over_Shoulder_Throw", 0.1, 0.35, 0.2, 1.0]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_GREED_TIME = 6.0`
  - `ZINC_GREED_COOLDOWN = 18.0`
  - `ZINC_GREED_RADIUS = 12.0`
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Un toque: una moneda tuya cae adonde apuntás (25 m) y los NPC a 12 m van a buscarla 6 s sin hacerte caso (`npc.greed`, cartel "Avaricia"). Cuesta una moneda. Recarga 18 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
