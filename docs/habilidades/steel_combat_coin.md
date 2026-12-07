---
id: steel_combat_coin
nombre: Moneda de combate
metal: acero
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 2
lógica:
gesto: F4
vfx:
integración:
---
# Moneda de combate (`steel_combat_coin`)

## Qué hacía en Godot

> Clic derecho: lanza una moneda hacia donde apuntas. Si apuntas a algo fijo (suelo, pared, farola) a menos de 25 m, la moneda queda clavada al instante y el empuje empieza ya: sirve para frenar una caída, saltar o desplazarte. Mantén el clic para seguir empujando; si te interpones con algo, el lazo se corta.
> Si apuntas a un enemigo, un objeto suelto o algo más lejos, sale como proyectil rápido (60 m/s) que hiere al chocar.
> Te empuja solo cuando la moneda está clavada en algo fijo o más pesado que tu poder. Entre impulsos hay 1 s de recarga.
> Cayendo, la moneda sale siempre hacia abajo (al menos 55° bajo la horizontal). En el aire, un aro suave en la mira te avisa cuando lo que apuntas está a distancia para impulsarte con la moneda.
> Mejora: el empuje gana fuerza con cada nivel de la Moneda.

## Antecedente en la rama `godot`

- Árbol: nace de `steel_light_push`. Se desbloqueaba con el metal en nivel 2 (`legacy_level`).
- Gesto: clave `coin_flick` → `["overhandthrow_adjusted", 0.12, 0.36, 0.29, 0.47, 0.5, 0.81, 0.18]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - (ninguna propia)

## En la web

Monedas en `src/allomancy/coins.js`.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F4 | resuelto: latigazo de carta animado a mano (`flicks` en `gestures.js`), tres variantes |
| VFX (G) | G4 | resuelto: chasquido de aire en la mano en el cuadro del latigazo (0,17 s), estela de aire tras la moneda y golpe de aire con bruma donde pega; `src/allomancy/vfx.js` |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
- 2026-12-06 — Fabri — Gesto en `src/character/gestures.js`: solo los brazos, sobre sus propias animaciones, en el suelo y en el aire; el torso gira hasta 50°.

Web (F7, 2026-12-07): la moneda no se clava; cae de las paredes. El texto citado de Godot difiere en eso.
