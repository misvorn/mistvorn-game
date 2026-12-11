---
id: iron_coin_magnet
nombre: Imán de monedas
metal: hierro
tipo: activa
alcance: activa sostenida (sexta de hierro; vuelve el 2026-12-11 con otro diseño)
nivel_godot: 2
lógica: L90
gesto: LF10
vfx: LG11
integración:
estado: hecho (lógica; gesto LF10 y VFX LG11 pendientes)
---
# Imán de monedas (`iron_coin_magnet`)

## Qué hace

Mientras se mantiene la tecla, las monedas del piso a menos de 15 m (más con el nivel) vuelan hacia vos a 16 m/s y se guardan
al tocarte. Cada segundo mantenido (hasta 10) suma 1 s de recarga, que corre desde que soltás. El hierro arde mientras se
sostiene. Números en `IRON.MAGNET` (`iron-skills.js`). La versión vieja (Godot, L32) está en `retiradas/iron_coin_magnet.md`.

## Tareas

- Lógica: L90. Gesto: LF10. VFX: LG11. Combo con la Lluvia (L89).
