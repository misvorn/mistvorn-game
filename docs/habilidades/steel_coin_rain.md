---
id: steel_coin_rain
nombre: Lluvia de monedas
metal: acero
tipo: activa
alcance: activa (sexta de acero; agregada por Lucho el 2026-12-11, 42 con la del Imán)
nivel_godot: —
lógica: L89
gesto: LF10
vfx: LG11
integración:
estado: hecho (lógica; gesto LF10 y VFX LG11 pendientes)
---
# Lluvia de monedas (`steel_coin_rain`)

## Qué hace

Se mantiene la tecla y se apunta (círculo en el piso, hasta 40 m); al soltar, salen monedas de las manos (20 por nivel, 100 en el 5) al aire, se juntan
a 10 m sobre la zona y caen en cono (todo ~2 s). Después, 4 s: cada 0,5 s hiere a los de la zona (5 m) y los frena al 60 %.
Las monedas quedan en el piso (se recogen o las trae `iron_coin_magnet`). Gasta las que tira y 10 de reserva; la mitad se pierde al tocar el piso y la otra queda, recarga 15 s.
Con el nivel: radio y duración (+15 % por nivel), daño y frenado. Números en `STEEL.RAIN` (`steel-skills.js`) y `skill-stats.js`.

## Tareas

- Lógica: L89. Gesto: LF10. VFX (telegraph y efectos): LG11 (hoy un anillo provisorio). Combo con `iron_coin_magnet` (L90).
