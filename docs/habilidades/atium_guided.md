---
id: atium_guided
nombre: Monedas guiadas
metal: atium
tipo: activa
alcance: pausada
nivel_godot: 12
lógica:
gesto:
vfx:
integración:
---
# Monedas guiadas (`atium_guided`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Un toque: lanzás hasta 5 monedas, una a cada enemigo distinto a 25 m, que lo siguen hasta pegarle. Gasta una moneda y un 4 % de tu atium por cada una; sin atium no sale.
> Recarga: 15 s. Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de `atium_shadows`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `coin_wave` → `["frisbee_throw_mx", 0.27, 0.47, 0.44, 1.0, 0.25]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_GUIDED_COST = 0.04` — de la reserva máxima de atium, por moneda
  - `ATIUM_GUIDED_COUNT = 5`
  - `ATIUM_GUIDED_RANGE = 25.0`
  - `ATIUM_GUIDED_SPEED = 45.0`
  - `ATIUM_GUIDED_COOLDOWN = 15.0`
  - `ATIUM_COST = 2`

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
