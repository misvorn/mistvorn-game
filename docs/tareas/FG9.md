---
id: FG9
dueño: Gabi
tipo: otra
prioridad: alta
estado: hecho
relacionadas: [L50, FG2, FG3]
---
## Qué hay que hacer
Arreglar la regresión de L50 en `npm run check -- coins`: "la que pega a alguien se suelta y no sigue por el piso". Después de golpear a alguien, la moneda sigue rodando **1,56 m** por el piso; el límite es 1,5 m y antes de FG2/FG3 eran 1,33 m.

## Por qué
Pasó a fallar en develop entre `dba7674` (pasaba, 1,33 m) y `8cbd745` (falla, 1,56 m); en el medio solo entraron FG2 (tres merges) y FG3. Fabri lo comprobó con develop solo, sin otras ramas. Un chequeo en rojo no deja mergear a nadie que toque monedas.

## Cuándo está hecha
`npm run check -- coins` en verde sin aflojar el límite de 1,5 m, y la moneda se ve quedarse cerca de quien golpeó.

## Notas
- 2026-12-14 — Fabri — Creada al revisar F43. No investigué cuál de los commits fue: lo más probable es algo de FG2 (combate) que cambie cómo la moneda pega o rebota en el cuerpo. `git bisect` entre `dba7674` y `8cbd745` con `npm run check -- coins` lo encuentra.
- 2026-12-17 — Gabi — No era FG2 ni FG3: con el azar fijado (misma semilla), `dba7674` y `8cbd745` dan lo mismo (1,28, 1,55 y 1,25 m con tres semillas).
  La moneda rebota hacia un costado al azar (`HIT_PUNCH.COIN.RICOCHET`, hasta 0,8 m/s, en `hit-punch.js`) y, si cae bien de costado, rueda 1,55 m: el chequeo
  pasaba o fallaba según la suerte. Arreglo: el costado baja a 0,5 m/s (el límite de 1,5 m queda igual). Con el azar en los dos extremos da 1,37 y 1,38 m, en el
  medio 1,24; sin fijar, 1,27. Toca un número de F32 (Fabri): la moneda rebota un poco menos de costado.
- 2026-12-17 — Gabi — Aprobada y cerrada. `npm run check -- coins` en verde (1,27 m); el resto de los chequeos no se corrió (Gabi pidió no correrlos salvo que ella lo pida).
