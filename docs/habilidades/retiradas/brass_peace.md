---
id: brass_peace
nombre: Paz absoluta
metal: latón
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica:
gesto: F18
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Paz absoluta (`brass_peace`)

## Qué hacía en Godot

> Un toque: en 15 m y durante 15 s nadie ataca a nadie, ni los koloss. Los jefes solo bajan el ritmo (quedan desalentados). Si golpeás a alguno, despierta solo ese.
> Recarga: 60 s.

## Antecedente en la rama `godot`

- Árbol: nace de `brass_yield` y `brass_crowd`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `clear_mind` → `["focus_mx", 0.20, 0.80, 0.55]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_PEACE_TIME = 15.0`
  - `BRASS_PEACE_RADIUS = 15.0`
  - `BRASS_PEACE_COOLDOWN = 60.0`

## En la web

Sí (L36, `src/allomancy/brass-skills.js`). Un toque: a 15 m, 15 s de calma para todos; si golpeás a uno, despierta solo ese. No hay jefes en la web (nadie queda solo desalentado). Recarga 60 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L36 | hecha |
| Gesto (F) | F18 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
