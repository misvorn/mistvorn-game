---
id: steel_coin_burst
nombre: Ráfaga de monedas
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 3
lógica: L31
gesto: F13
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Ráfaga de monedas (`steel_coin_burst`)

## Qué hacía en Godot

> Lanza monedas en abanico hacia donde apunta el ratón. Gasta una moneda del monedero por cada una.
> Siempre sale una cantidad impar, con una moneda justo en el centro, donde apuntas.
> Con cada nivel salen más monedas y el cono se abre hasta cerrar un círculo completo a tu alrededor; las que sobran salen hacia arriba y hacia abajo.
> Monedas por nivel: %s.
> (Los %d se llenan con las constantes de abajo; ver `tooltip_parts`.)

## Antecedente en la rama `godot`

- Árbol: nace de `steel_combat_coin`. Se desbloqueaba con el metal en nivel 3 (`legacy_level`).
- Gesto: clave `coin_wave` → `["frisbee_throw_mx", 0.27, 0.47, 0.44, 1.0, 0.25]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `FAN_MIN_LEVEL = 2` — el imán de hierro
  - `BURST_MIN_LEVEL = 3` — la ráfaga de monedas de acero
  - `FAN_RADIAL_LEVEL = 15`
  - `FAN_MIN_ANGLE = 0.5236` — 30°
  - `FAN_MAX_ANGLE = 5.7596` — 330°
  - `BURST_CIRCLE = 15`

## En la web

Sí (L31, `src/allomancy/steel-skills.js`). Se apunta: mantener la tecla y soltar. Sale por la línea de la cámara a 13 + 14 × acero m/s, derecho; el poder sale a los 0,77 s del gesto (placeholder: el de tirar). Con el Escudo puesto, lo hace reventar. Recarga 0,5 s. Emite `cast:hit` al salir e `impact` por golpe.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L31 | hecha |
| Gesto (F) | F13, LF1 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri. LF1: revisarla con el golpe a 0,3 s (L46) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
