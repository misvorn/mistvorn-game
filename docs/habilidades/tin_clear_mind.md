---
id: tin_clear_mind
nombre: Mente despejada
metal: estaño
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 16
lógica:
gesto: F16
vfx:
integración:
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

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F16 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
