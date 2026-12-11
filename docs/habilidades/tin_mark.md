---
id: tin_mark
nombre: Marca del cazador
metal: estaño
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 12
lógica: L34
gesto: F16
vfx:
integración:
---
# Marca del cazador (`tin_mark`)

## Qué hacía en Godot

> Un toque apuntando a un enemigo: lo marcas 15 s y recibe un 25 % más de daño tuyo. Si lo ves de frente, su silueta se remarca con fuerza. Si hay una pared, ves un humo más denso y concentrado de donde estaba hace solo 0,2 s.
> El estaño arde mientras dura.
> Recarga: 25 s.

## Antecedente en la rama `godot`

- Árbol: nace de `tin_focus`. Se desbloqueaba con el metal en nivel 12 (`legacy_level`).
- Gesto: clave `hunter_mark` → `["pointing_forward_mx", 0.25, 0.62, 0.45]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `MARK_TIME = 15.0`
  - `MARK_COOLDOWN = 25.0`

## En la web

Sí (L34, `src/allomancy/tin-skills.js`). Un toque (el estaño arde 15 s): el enemigo más cerca de la mira (9°, hasta 80 m, sin necesidad de verlo) queda marcado 15 s: tus golpes le hacen ×1,25 (`npc.playerHurt`) y el estaño lo muestra a 80 m (borde fuerte dorado de frente; tras una pared, humo denso con 0,2 s de retraso). Recarga 25 s.

Gesto, efecto y sonido (LF8, LF9): la lanza con dos dedos; sobre la presa queda un ojo de bruma dorada que se ve a través de las
paredes, y por donde camina deja un rastro de bruma (la referencia es el Track de Bounty Hunter). Arpa. El efecto
es provisional hasta que Gabi lo vea (LG6).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L34 | hecha |
| Gesto (F) | F16, LF8 | Rehecho en LF8 (`src/character/skill-poses.js`) |
| VFX (G) | LG6 | provisional, hecho en LF8 |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
