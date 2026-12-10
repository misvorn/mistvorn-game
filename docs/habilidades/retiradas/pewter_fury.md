---
id: pewter_fury
nombre: Furia
metal: peltre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica: L33
gesto: F15
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Furia (`pewter_fury`)

## Qué hacía en Godot

> Un toque: durante 8 s el peltre arde avivado sin gastar metal, y pegas un 30 % más fuerte. Al terminar quedas sin aliento un momento.
> Recarga: 45 s.

## Antecedente en la rama `godot`

- Árbol: nace de `pewter_charge` y `pewter_slam`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `fury` → `["roar_mx", 0.15, 0.85, 0.35]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `FURY_TIME = 8.0`
  - `FURY_COOLDOWN = 45.0`

## En la web

Sí (L33, `src/allomancy/pewter-skills.js`). Un toque (no se puede con la resaca del peltre): 8 s con el peltre avivado y lleno, sin gastar, y × 1,3 de daño (golpes, Embestida y Martillazo). Al terminar vuelve como estaba (encendido o apagado) y quedás sin aliento. Recarga 45 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L33 | hecha |
| Gesto (F) | F15 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
