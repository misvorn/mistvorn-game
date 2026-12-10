---
id: bronze_foresee
nombre: Anticipar
metal: bronce
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 4
lógica:
gesto: F20
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Anticipar (`bronze_foresee`)

## Qué hacía en Godot

> Pasiva: con bronce encendido, el pulso de un alomántico brilla medio segundo antes de que use un poder; con el Lord Legislador, cuando empieza a preparar uno. Tiempo justo para esquivar o hacer parry.

## Antecedente en la rama `godot`

- Árbol: nace de `bronze_pulse`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - (ninguna propia)

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Pasiva, con bronce encendido: medio segundo antes de que un alomántico que sentís use un poder (su recarga, `npc.powerIn`), un pulso amarillo sobre él (`senses.warn`). Sin el Lord Legislador.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
