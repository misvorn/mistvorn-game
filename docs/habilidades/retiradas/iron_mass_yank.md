---
id: iron_mass_yank
nombre: Atracción masiva
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica: L32
gesto: F14
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Atracción masiva (`iron_mass_yank`)

## Qué hacía en Godot

> Un toque: tira de todos los enemigos con metal en 12 m a la vez y los junta en un anillo a tu alrededor; quedan aturdidos 1,2 s. Solo a los que pesan hasta tu poder de tirón (sube con los niveles del Tirón básico).
> Recarga: 20 s.

## Antecedente en la rama `godot`

- Árbol: nace de `iron_drag`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `mass_yank` → `["magic_pull_blast_mx", 0.15, 0.52, 0.48]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `YANK_COOLDOWN = 20.0`
  - `YANK_RADIUS = 12.0`

## En la web

Sí (L32, `src/allomancy/iron-skills.js`). Un toque: todos los que lleven metal a 12 m (que pesen hasta tu poder de tirón y a la vista) vienen hacia vos hasta un anillo de 3 m y quedan aturdidos 1,2 s. Recarga 20 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L32 | hecha |
| Gesto (F) | F14 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
