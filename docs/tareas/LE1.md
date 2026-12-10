---
id: LE1
dueño: Equipo
tipo: integración
prioridad: alta
estado: sin hacer
relacionadas: [L24, F4, G4, L31, F13, G12, GL1, GF1, LF1]
---
## Qué hay que hacer
Integración del acero, la primera familia completa (lógica, gesto y VFX mergeados): Empuje, Tirón y moneda (L24, F4,
G4) y Ráfaga, Escudo, Campo magnético y Lanza (L31, F13, G12). Sesión de los tres; la hace quien comparte pantalla.
Revisar que eventos (`cast:start`, `cast:hit`, `cast:end`, `impact`), gesto y efecto coinciden, con el balance de L46.
La Ráfaga con el golpe a 0,3 s queda pendiente de LF1 si no está: se registra como condición.

## Cuándo está hecha
`hecho` al mergear lo que se corrija en la sesión; `testeado` cuando los tres la jugaron con `?probar=acero&soldados=3`
y la aprueban.

## Notas
- 2026-12-08 — Lucho — Creada a pedido de Lucho, del plan para H2 y la limpieza.
- 2026-12-09 — Lucho — Aviso: con el plan de habilidades v2 (docs/habilidades/PLAN_V2.md), la Ráfaga y la Lanza se retiran. Esta integración se reduce a Empuje, Tirón, Moneda, Escudo y Campo magnético; el Escopetazo (L76, LF5, LG4) entra en una integración posterior. Se prueba con el balance de L46 y las tareas de limpieza (L71, LF4, LG3) ya hechas.
