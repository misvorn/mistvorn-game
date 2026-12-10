---
id: zinc_storm
nombre: Tormenta de emociones
metal: cinc
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica:
gesto: F17
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Tormenta de emociones (`zinc_storm`)

## Qué hacía en Godot

> Un toque: a cada NPC a 15 m le das la emoción que mejor le encaja durante 20 s. Ira a los guardias, koloss y alománticos, que se atacan entre ellos (y te llevás el 50 % de la experiencia de esas muertes); pánico a los ciudadanos; y lealtad al más débil que pelee, que pasa a pelear por vos.
> Recarga: 60 s.

## Antecedente en la rama `godot`

- Árbol: nace de `zinc_contagion` y `zinc_tame`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `zinc_storm` → `["burst_open_mx", 0.05, 0.65, 0.5]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_STORM_TIME = 20.0`
  - `ZINC_STORM_COOLDOWN = 60.0`
  - `ZINC_STORM_RADIUS = 15.0`
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Un toque: a 15 m, si pelean más de uno, el más débil queda domado y el resto enardecido peleando contra el más cercano (`npc.rage`, cartel "Furia"); te llevás el 50 % de lo que maten. No hay ciudadanos en la web (sin pánico). Recarga 60 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
