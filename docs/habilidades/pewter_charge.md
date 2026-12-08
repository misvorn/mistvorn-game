---
id: pewter_charge
nombre: Embestida
metal: peltre
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 4
lógica: L33
gesto: F15
vfx:
integración:
---
# Embestida (`pewter_charge`)

## Qué hacía en Godot

> Un toque: te lanzas hacia donde miras unos 0,4 s a gran velocidad; a quien toques en el camino lo golpeas, lo empujas y lo dejas aturdido 1,5 s. Más fuerte con el peltre encendido.
> Recarga: 8 s.

## Antecedente en la rama `godot`

- Árbol: nace de `pewter_strike`. Se desbloqueaba con el metal en nivel 4 (`legacy_level`).
- Gesto: Sin gesto de poder: usa el clip de arremetida (`rig.play_dash`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `CHARGE_COOLDOWN = 8.0`

## En la web

Sí (L33, `src/allomancy/pewter-skills.js`). Un toque (enciende el peltre 1,2 s): 0,4 s a 19 m/s × (1 + 0,3 peltre) hacia donde mirás (`ctl.charge`); a quien toques (1,8 m, delante) le pega 18 × (1 + 0,75 peltre) × Furia, lo empuja 14 y lo aturde 1,5 s, una vez por embestida. Recarga 8 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L33 | hecha |
| Gesto (F) | F15 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
