---
id: tin_clear_mind
nombre: Mente despejada
metal: estaño
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 16
lógica: L34
gesto: F16
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Mente despejada (`tin_clear_mind`)

## Qué hacía en Godot

> Un toque: durante 12 s casi nada te descontrola. Los relámpagos no te encandilan, no te aplacan ni te enardecen, los golpes apenas te empujan ni te hacen perder el equilibrio y tu guardia no se rompe. Además se te quita al instante lo que tengas encima.
> Recarga: 30 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: clave `clear_mind` → `["focus_mx", 0.20, 0.80, 0.55]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `CLEAR_TIME = 12.0`
  - `CLEAR_COOLDOWN = 30.0`

## En la web

Sí (L34, `src/allomancy/tin-skills.js`). Un toque (el estaño arde 12 s): 12 s en que los golpes te empujan un 30 % y la guardia no se rompe aunque no tengas resistencia (`melee.steady`). Lo de no encandilarte ni ser aplacado o enardecido queda expuesto (`tinSkills.clearMinded`) para cuando existan (cinc y latón, L35-L36). Recarga 30 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L34 | hecha |
| Gesto (F) | F16 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
