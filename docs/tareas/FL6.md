---
id: FL6
dueño: Lucho
tipo: lógica
habilidad: steel_shotgun
prioridad: media
estado: no hecho
relacionadas: [L76, LF5, LG4]
---
## Qué hay que hacer
Revisar y aprobar el balance del Escopetazo. Fabri pidió que se sintiera como una escopeta de verdad y se cambió la mecánica de L76 en
la rama de LF5 (`src/allomancy/steel-skills.js`, `STEEL.SHOTGUN`; `coins.launch` suma `fade` y `pellet`):
- Cono redondo (una moneda al centro y cuatro en ronda) en vez del abanico plano, a 40 m/s más el acero (antes 13 más el acero).
- Pierde daño con la distancia: entero hasta 2,5 m y 40 % a los 9 m (antes, parejo hasta 8 m).
- Tres monedas en el mismo enemigo a menos de 4 m lo levantan y lo aturden 0,9 s (es la excepción a la regla de L51).
- Retroceso: a ella la empuja 2,5 m/s hacia atrás, y 5 m/s en el aire.
- Sale a los 0,18 s de soltar la tecla (antes 0,3). Siguen siendo 5 monedas, 10 de metal y 6 s de recarga.

Medido a 3 m con el acero encendido: 55 de daño (un soldado medio tiene 60 de vida); antes, unos 21.

## Cuándo está hecha
Lucho lo prueba y aprueba los números o los ajusta, y `npm run check -- acero` queda en verde.

## Notas
- 2026-12-10 — Fabri — Creada por Fabri para Lucho. Conviene verla antes de mergear LF5, porque cambia lo que aprobó L76.
- 2026-12-11 — Fabri — LF5 ya está en `develop`: se puede probar ahí (`?sala=metal-acero`).
- 2026-12-11 — Fabri — **Propuesta de respuesta** (la tarea la cierra Lucho): queda como está. A 3 m hace 55 y un soldado medio tiene 60, así que no mata de
  un tiro, gasta 5 monedas y recarga en 6 s. Con unas 100 monedas en la historia son 20 tiros: el costo pesa solo. Si a Lucho le parece mucho,
  tocar primero el aturdido (`STUN` 0,9 a 0,6 s), no el daño, que es lo que lo hace sentir escopeta.
