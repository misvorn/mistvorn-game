---
id: copper_decoy
nombre: Señuelo
metal: cobre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica:
gesto: F19
vfx:
integración:
---
# Señuelo (`copper_decoy`)

## Qué hacía en Godot

> Un toque: dejás una nube falsa donde estás parado. Durante 6 s los enemigos a 25 m (guardias, koloss, alománticos que te buscan con bronce) van hacia ahí y no te hacen caso. Al que llega, la nube lo encandila 2 s.
> Recarga: 18 s.

## Antecedente en la rama `godot`

- Árbol: nace de `copper_vanish`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: clave `burn_focus` → `["mage_soell_cast_6", 0.1, 0.45, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_DECOY_TIME = 6.0`
  - `COPPER_DECOY_RADIUS = 25.0`
  - `COPPER_DECOY_STUN = 2.0` — al que llega, la nube lo encandila
  - `COPPER_DECOY_COOLDOWN = 18.0`

## En la web

Sí (L37, `src/allomancy/copper-skills.js`). Un toque: una nube falsa donde estás; 6 s los enemigos a 25 m van hacia ella (`npc.lure`, aunque quemen cobre; cartel "Avaricia") y al que llega lo encandila 2 s. Recarga 18 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L37 | hecha |
| Gesto (F) | F19 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
