---
id: steel_magnetic_field
nombre: Campo magnético
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica: L31
gesto: F13
vfx:
integración:
---
# Campo magnético (`steel_magnetic_field`)

## Qué hacía en Godot

> Durante %d segundos un campo magnético te rodea (hasta %d m): las monedas y proyectiles metálicos enemigos que se acercan se desvían y vuelven hacia quien los lanzó, con su misma velocidad y daño. Es la defensa contra ataques a distancia.
> Combinación: el Imán de monedas con el campo puesto trae todas las monedas cercanas, rebotan hacia afuera y el campo se rompe en una onda de choque. Encenderlo con el Escudo de monedas puesto hace reventar el escudo.
> Recarga: %d s.
> (Los %d se llenan con las constantes de abajo; ver `tooltip_parts`.)

## Antecedente en la rama `godot`

- Árbol: nace de `steel_coin_shield`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `field` → `["mage_soell_cast_1", 0.2, 0.65, 0.5]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `FIELD_RADIUS = 3.5`
  - `FIELD_DURATION = 5.0`
  - `FIELD_COOLDOWN = 12.0`

## En la web

Sí (L31, `src/allomancy/steel-skills.js`). Se apunta: al soltar, 5 s a 3,5 m del pecho, las monedas de un enemigo (`owner`) que vienen hacia vos vuelven hacia él a 1,1× y pasan a ser tuyas. Con el Escudo puesto, lo hace reventar. Recarga 12 s. Todavía no hay enemigos que tiren monedas (L30). La combinación con el Imán de monedas es de L32.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L31 | hecha |
| Gesto (F) | F13 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
