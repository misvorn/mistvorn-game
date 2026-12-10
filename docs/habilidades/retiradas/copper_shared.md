---
id: copper_shared
nombre: Nube compartida
metal: cobre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica:
gesto: F19
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Nube compartida (`copper_shared`)

## Qué hacía en Godot

> Un toque: durante 15 s tu domado y los aliados a 8 m quedan bajo tu nube, inmunes al cinc y al latón ajenos.
> Recarga: 30 s.

## Antecedente en la rama `godot`

- Árbol: nace de `copper_vanish`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `field` → `["mage_soell_cast_1", 0.2, 0.65, 0.5]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_SHARED_TIME = 15.0`
  - `COPPER_SHARED_RADIUS = 8.0`
  - `COPPER_SHARED_COOLDOWN = 30.0`

## En la web

Sí (L37, `src/allomancy/copper-skills.js`). Un toque: 15 s tu domado a 8 m queda bajo tu nube, inmune al cinc y al latón ajenos (`npc.cloud`). Recarga 30 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L37 | hecha |
| Gesto (F) | F19 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
