---
id: pewter_last_stand
nombre: Último aliento
metal: peltre
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 16
lógica: L33
gesto: F15
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Último aliento (`pewter_last_stand`)

## Qué hacía en Godot

> Pasiva: cuando un golpe te dejaría por debajo del 20 % de vida, sobrevives (con 1 de vida como mínimo), eres intocable 3 s y te curas un 40 % de tu vida en ese tiempo. Se activa sola.
> Recarga: 60 s.

## Antecedente en la rama `godot`

- Árbol: nace de `pewter_endurance`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `LAST_STAND_TIME = 3.0`
  - `LAST_STAND_COOLDOWN = 60.0`

## En la web

Sí (L33, `src/allomancy/pewter-skills.js`, pasiva; `vitals.beforeHurt`). Un golpe que te dejaría bajo el 20 % te deja con 1 como mínimo; 3 s nada te toca y te curás el 40 % de la vida en ese tiempo. Recarga 60 s. Emite cast:start y cast:hit al saltar, cast:end al terminar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L33 | hecha |
| Gesto (F) | F15 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
