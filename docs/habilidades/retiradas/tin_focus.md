---
id: tin_focus
nombre: Foco
metal: estaño
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica: L34
gesto: F16
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Foco (`tin_focus`)

## Qué hacía en Godot

> Un toque: durante 5 s la cámara hace zoom (el campo de visión baja un 40 %) y tienes un 25 % más de probabilidad de crítico.
> Recarga: 20 s.

## Antecedente en la rama `godot`

- Árbol: nace de `tin_senses`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: clave `tin_focus` → `["thinking_mx", 0.10, 0.66, 0.25]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `FOCUS_TIME = 5.0`
  - `FOCUS_COOLDOWN = 20.0`

## En la web

Sí (L34, `src/allomancy/tin-skills.js`). Un toque (el estaño arde 5 s): 5 s con el campo de visión al 60 % (`player.fovScale`, suave) y +25 % de probabilidad de crítico en el cuerpo a cuerpo (`melee.critBonus`). Recarga 20 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L34 | hecha |
| Gesto (F) | F16 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
