---
id: iron_pull
nombre: Tirón básico
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 1
lógica:
gesto: F4
vfx:
integración:
---
# Tirón básico (`iron_pull`)

## Qué hacía en Godot

> Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo trae hacia ti. Lo más liviano que tu poder viene curvando si te mueves; una moneda se guarda al tocarte y otro objeto puede golpearte. Lo fijo o más pesado que tu poder (farolas, rejas, techos) no se mueve: te acerca a él, así puedes subir a un techo.
> Al soltar la tecla, lo que traías cae con la física normal. Al terminar un agarre pasa solo al siguiente metal dentro del círculo.
> Tu poder de tirón es tu peso en el nivel 1 y sube con cada nivel de este poder, igual que la fuerza.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: clave `pull_heavy` → `["mage_soell_cast_3", 0.1, 0.6, 0.27]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BODY_MASS = 70.0`
  - `POWER_PER_LEVEL = 0.15`

## En la web

Tirón en `src/allomancy/steel-iron.js`.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F4 | resuelto: `mage_soell_cast_3` (Vin), la mano derecha al metal |
| VFX (G) | G4 | resuelto: la hebra se enciende y la onda de aire viene del metal y revienta en el pecho; `src/allomancy/vfx.js` |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
- 2026-12-06 — Fabri — Gesto en `src/character/gestures.js`: solo los brazos, sobre sus propias animaciones, en el suelo y en el aire; el torso gira hasta 50°.
