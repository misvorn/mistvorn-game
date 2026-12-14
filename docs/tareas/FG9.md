---
id: FG9
dueño: Gabi
tipo: otra
prioridad: alta
estado: no hecho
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
