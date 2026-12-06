---
id: steel_coin_shield
nombre: Escudo de monedas
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto:
vfx:
integración:
---
# Escudo de monedas (`steel_coin_shield`)

## Qué hacía en Godot

> Pulsa la tecla: monedas del monedero giran a tu alrededor en órbitas inclinadas que se cruzan, como el escudo de maná de un mago. Cada golpe cuerpo a cuerpo que te den tiene una probabilidad de ser desviado: sin daño ni empuje. No frena proyectiles (para eso está el Campo magnético).
> Dura 5,5 s y se retira solo (o pulsando de nuevo): las monedas no se gastan, vuelven al monedero.
> Con más monedas, más probabilidad. Monedas por nivel: %s.
> Combinación: la Ráfaga de monedas o el Campo magnético con el escudo puesto lo hacen reventar: sus monedas y muchas más del monedero salen volando, con una onda magnética.
> (Los %d se llenan con las constantes de abajo; ver `tooltip_parts`.)

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: clave `coin_shield` → `["mage_soell_cast_6", 0.1, 0.7, 0.4]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `SHIELD_DURATION = 5.5`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | | pendiente |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
