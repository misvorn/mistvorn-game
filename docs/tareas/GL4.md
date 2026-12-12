---
id: GL4
dueño: Lucho
tipo: lógica
habilidad: steel_coin_rain
prioridad: baja
estado: no hecho
relacionadas: [LG11]
---
## Qué hay que hacer
Propuesta de Gabi para la Lluvia de monedas (`steel_coin_rain`), vista al hacerle el efecto (LG11): que se **canalice**.

Hoy, al soltar, todas las monedas suben juntas al punto de arriba (`RAIN.RISE`) y después se van soltando sobre la zona
durante unos 2 s (`RAIN.SHOWER`). La propuesta:

1. **Canalizar:** mientras dura, ella se queda lanzando, en vez de tirarlas todas de golpe.
2. **En tandas:** las monedas salen en tandas de 3 o 4, según el total que tenga que tirar (por ejemplo, 20 monedas son
   5 o 6 tandas), una detrás de la otra, y cada tanda cae sobre la zona.
3. Lo que hay que decidir con el equipo, porque cambia el juego de la habilidad:
   - si mientras canaliza se puede mover, o queda quieta;
   - qué pasa si la cortan (un golpe, un aturdido): si se pierden las monedas que faltaban o caen igual;
   - cómo queda el ritmo del daño de la zona (`TICK`, `TIME`) con monedas que llegan de a poco.
4. Si es posible, un evento por tanda (por ejemplo `events` 'rainVolley' con las monedas de esa tanda), para que el
   efecto saque la estela de las manos y las colas en cada tanda.

## Cuándo está hecha
La Lluvia se canaliza y tira las monedas en tandas de 3 o 4. Lucho lo prueba en `?sala=prueba-2` (estación Lluvia) y
Gabi lo ve con su efecto.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Lucho. Es una propuesta: se conversa antes (cambia cómo se juega la
  habilidad). El efecto de hoy (LG11) no depende de esto; cuando esté, se adapta la estela a las tandas.
