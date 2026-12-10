---
id: bronze_resonance
nombre: Resonancia
metal: bronce
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 16
lógica:
gesto: F20
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Resonancia (`bronze_resonance`)

## Qué hacía en Godot

> Pasiva: con bronce encendido, tus golpes a un alomántico que sentís quemar metales hacen +25 % de daño.

## Antecedente en la rama `godot`

- Árbol: nace de `bronze_hunt`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRONZE_RESONANCE = 1.25`

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Pasiva, con bronce encendido: +25 % a tus golpes a un alomántico que sentís quemar metales (`PLAYER_AURA.strikeBonus`).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
