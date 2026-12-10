---
id: steel_shotgun
nombre: Escopetazo de monedas
metal: acero
tipo: activa
alcance: activa (plan v2)
nivel_godot: —
lógica: L76
gesto: LF5
vfx: LG4
integración:
estado: hecha, a aprobar (FL6)
---
# Escopetazo de monedas (`steel_shotgun`)

Nueva del plan v2 (`PLAN_V2.md`, L72). No existía en Godot.

## Qué hace

5 monedas en un cono angosto, hasta 9 m. De cerca pega entero (desde 2,5 m va perdiendo daño, hasta el 40 %); tres o más monedas en
el mismo enemigo a menos de 4 m lo levantan y lo aturden 0,9 s. A Vin la empuja hacia atrás, más en el aire. Números en
`STEEL.SHOTGUN` (`src/allomancy/steel-skills.js`); el balance lo revisa Lucho en FL6.

Cómo se ve y suena: cono de bruma y golpe de aire (provisional, LG4); un empujón de acero y no pólvora: el golpe grave de un
tiro apagado, cinco monedas que cantan y las campanitas del acero (`shotgun` en `src/audio/sfx.js`).

## Qué adapta

`steel_spear`, `steel_coin_burst`. El código viejo está en git, commit `eefb0a9` (antes de L71).

## Tareas

- Lógica: L76. Gesto: LF5. VFX: LG4. Integración: la crea quien cierre la tercera parte.
- Estado: la lógica (L76) y el gesto (LF5) están; falta que Gabi confirme el efecto (LG4).
