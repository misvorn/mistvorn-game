---
id: bronze_rhythm
nombre: Ritmo
metal: bronce
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto: F20
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Ritmo (`bronze_rhythm`)

## Qué hacía en Godot

> Pasiva: si le pegás a alguien en el momento que avisa Anticipar (hasta un poco después de su golpe), tu contraataque es un crítico.

## Antecedente en la rama `godot`

- Árbol: nace de `bronze_foresee`. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRONZE_RHYTHM_WINDOW = 0.4` — después del aviso de Anticipar y del golpe, todavía vale

## En la web

Sí (L38, `src/allomancy/bronze-skills.js`). Pasiva, con bronce encendido: pegarle a un alomántico desde el aviso de Anticipar hasta 0,4 s después de su golpe es un crítico (×2, `PLAYER_AURA.strikeBonus`).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L38 | hecha |
| Gesto (F) | F20 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
