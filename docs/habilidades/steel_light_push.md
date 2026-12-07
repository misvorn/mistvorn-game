---
id: steel_light_push
nombre: Empuje básico
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F4
vfx:
integración:
---
# Empuje básico (`steel_light_push`)

## Qué hacía en Godot

> Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo empuja lejos de ti. Lo fijo (farolas, rejas, anclas) o más pesado que tu poder no se mueve: te empuja a ti en sentido contrario. Lo más liviano sale despedido y casi no te mueve.
> Tu poder de empuje es tu peso en el nivel 1 y sube con cada nivel de este poder: mueves cosas cada vez más pesadas que tú, y con más fuerza.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `steel_push` → `["Punch_Forward_with_Both_Fists", 0.3, 0.6, 0.45]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BODY_MASS = 70.0`
  - `POWER_PER_LEVEL = 0.15`

## En la web

Empuje en `src/allomancy/steel-iron.js`.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F4 | resuelto: `Punch_Forward_with_Both_Fists` (Vin), las dos manos al metal |
| VFX (G) | G4 | resuelto: la hebra de bruma se enciende, una onda de aire viaja por ella y revienta en el metal (retroceso en el pecho); `src/allomancy/vfx.js` |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
- 2026-12-06 — Fabri — Gesto en `src/character/gestures.js`: solo los brazos, sobre sus propias animaciones, en el suelo y en el aire; el torso gira hasta 50°.
