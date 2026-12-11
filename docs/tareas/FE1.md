---
id: FE1
dueño: Equipo
tipo: integración
prioridad: alta
estado: hecho
relacionadas: [L87, F39, L92, LG13, L80]
---
## Qué hay que hacer
Que el sigilo funcione en el desafío de estaño ("Llegá al aro sin que te vean") y en todo guardia (L87). Al probarlo, Fabri encontró:
los guardias veían en 360° (a 14 m, 9 m agachada, sin importar hacia dónde miraban), uno quedaba trabado contra una caja de su
ronda (también en `develop`), volvían a la ronda en línea recta contra las paredes y no se veía hacia dónde miraban.

Arreglo (`src/character/guard.js`, Lucho; `src/levels/level.js`; `src/main.js`):
- Ven hacia adelante: todo el alcance en 110° (`GUARD.FOV`), un 40 % a los costados hasta 190° (`SIDE`, `SIDE_REACH`) y nada por la
  espalda, salvo pegado (`FEEL`, 1,5 m). Persiguiéndote no se aplica.
- Agachada, el alcance baja a la mitad (`CROUCH_NOTICE` 0,65 → 0,5: 7 m de frente).
- Un golpe tuyo (moneda, piña) lo da vuelta y te persigue aunque no te viera.
- La ronda va por la navmesh (`pursue`): rodean cajas y paredes. Después de revisar o de perderte, vuelven al punto más cercano de su ronda.
- El guardia que da la alarma cuenta como "te vieron" en los desafíos y niveles, aunque no pelee (antes solo contaba si peleaba).
- Cono de visión en el piso, provisional hasta LG13: en las salas siempre y en la ciudad con estaño. Claro en calma, ámbar sospechando,
  naranja revisando; una línea marca hasta dónde ve agachada. No se corta con las paredes.

## Cuándo está hecha
Jugado en `?sala=metal-estano&desafio=1` (y la estación 4 de `?sala=metal-estano`): por la espalda y agachada se pasa, de frente te
ven, las rondas no se traban y se entiende hacia dónde mira cada uno. `hecho` cuando Fabri lo aprueba; `testeado` cuando lo jugaron los tres.

## Notas
- 2026-12-11 — Fabri — Creada en conjunto a pedido de Fabri; toca lógica de Lucho (L87), por eso es de integración. Chequeo nuevo en
  `soldado` (por la espalda no ve, agachada a 8 m tampoco, un golpe de atrás lo da vuelta). Medido en la estación: el guardia del medio
  andaba 1,2 m en 12 s y se trababa 8 veces (`develop`); ahora anda 11 m sin trabarse, y al volver de revisar, 1 traba contra 17.
  Queda sin hacer: el Rastro (L80, `futureRoute`) sigue dibujando la ronda en línea recta, aunque ahora rodeen las cajas.
  Chequeos que cambiaron porque suponían la vista en 360°: `soldado` e `inteligencia` ponen al soldado mirándote (`standFacing`, solo
  para chequeos); el robot de `niveles` en el Rastro y en "La ronda" (build-sigilo) ahora va agachado y cruza cuando la ronda que
  muestra el Rastro deja el tramo fuera de la vista (antes pasaba porque un guardia que daba la alarma sin pelear no contaba como
  "te vieron"). En verde: `niveles`, `soldado`, `inteligencia`, `modo-desafios`, `estaño`, `navmesh`, `grupo`, `encuentro`, `estados`.
  `inteligencia` falló una vez en "también en el koloss", que compara tamaños de koloss al azar: no tiene que ver con este cambio.
- 2026-12-11 — Fabri — Probada y aprobada por Fabri. Queda `testeado` cuando la jueguen Lucho y Gabi.
