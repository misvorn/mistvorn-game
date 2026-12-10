---
id: copper_ambush
nombre: Golpe a traición
metal: cobre
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto: F19
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Golpe a traición (`copper_ambush`)

## Qué hacía en Godot

> Pasiva: con cobre encendido, pegarle a alguien que no te ve (que no estaba peleando, o que te perdió de vista) hace +50 % de daño.

## Antecedente en la rama `godot`

- Árbol: nace de `copper_decoy`. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `COPPER_AMBUSH = 1.5` — el golpe a traición
  - `COPPER_AMBUSH_GRACE = 2.0` — después de los 4 s, todavía vale

## En la web

Sí (L37, `src/allomancy/copper-skills.js`). Pasiva (con puntos y cobre encendido): +50 % de daño al que no está peleando o te perdió de vista (`PLAYER_AURA.strikeBonus` en `npc.js`).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L37 | hecha |
| Gesto (F) | F19 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
