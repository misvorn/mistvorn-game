---
id: pewter_slam
nombre: Martillazo
metal: peltre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica: L33
gesto: F15
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Martillazo (`pewter_slam`)

## Qué hacía en Godot

> Un toque en el suelo: golpeas la tierra con una onda de choque de 6 m que daña, empuja y aturde 1,2 s a todos los que te rodean.
> Recarga: 12 s.

## Antecedente en la rama `godot`

- Árbol: nace de `pewter_strike`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: Sin gesto de poder: usa el clip de aterrizaje (`rig.play_land`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `SLAM_COOLDOWN = 12.0`
  - `SLAM_RADIUS = 6.0`

## En la web

Sí (L33, `src/allomancy/pewter-skills.js`). Un toque en el piso (no enciende el peltre): a los 0,3 s, a todos a 6 m (y 2,5 m de alto) les pega 26 × (1 + 0,75 peltre) × Furia, los empuja 16 hacia afuera y los aturde 1,2 s. Las piezas de metal sueltas todavía no reciben el empujón (en Godot sí). Recarga 12 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L33 | hecha |
| Gesto (F) | F15 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
