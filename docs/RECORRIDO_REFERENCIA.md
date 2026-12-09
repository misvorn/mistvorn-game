# Recorrido de referencia (F3, H1)

Zona de Luthadel entre la Plaza de la Fuente y la tienda de Clubs (con el plano de los libros, L61-L63, la tienda está al
oeste del barrio de casas). Sirve para probar movimiento, parkour, anclajes, vuelo,
alturas e interior siempre en el mismo lugar. `npm run route` lo juega solo de punta a punta (`tools/route-check.mjs`).

**Empezar:** `npm run dev` y abrir `http://localhost:5173/?en=4,24`. V cambia entre Vin y el monigote.
Coordenadas en metros (x, z); z crece hacia el sur.

| # | Tramo | De → a | Qué hacer | Qué prueba |
|---|---|---|---|---|
| 1 | Patio de la plaza | (4, 24) → (4, 2) | Hacia el patio elevado (norte) con Shift: subirse de un salto | Correr y vault |
| 2 | Farol | (4, 2) → (6, 66) | Volver al sur, bordeando por el este | Locomoción y desnivel (la explanada baja 1,5 m) |
| 3 | Ancla | (6, 66) | Encender hierro (F2), mirar el farol de (6, 72) y mantener clic | Anclaje fijo: te lleva hacia él |
| 4 | Barrio de casas | → (−36, 34) | Ir al oeste por la calle entre las dos hileras | Calle estrecha, cámara contra paredes |
| 5 | Techo | (−36, 34) | Mirar al sur, encender acero (F1), doble Espacio y avanzar: cornisa de la puerta (2,9 m) y de ahí al techo | Vuelo, aterrizaje y altura |
| 6 | Bajada | techo → (−54, 56) → (−58, 14) | Saltar por detrás de la casa y salir al oeste, bordeando el barrio hacia el norte | Caída y aterrizaje |
| 7 | Calle | (−70, 14) → (−84, 18) → (−84, 24) | Ir al oeste hasta la puerta de la tienda | Giros |
| 8 | Tienda de Clubs | (−84, 32) → sótano | Entrar, bajar la rampa del fondo (2,75 m) y volver a salir | Interior, escalera y techo bajo |

**Cómo reconocer el taller:** casa beige sola frente a una plazoleta, con un tirante de madera oscura entre los dos
pisos y la puerta **abierta** que mira al norte. Atajo: `http://localhost:5173/?en=-84,22` y darse vuelta (mirar al sur).

## Límites conocidos

- **Las casas de la ciudad no se chocan** (`src/world/city.js`): en los tramos 6 y 7 hay que ir por la calle; los únicos
  techos sólidos son los seis del barrio (tramo 5).
- Las casas del barrio no tienen interior; el único del recorrido es el taller.
- Los techos no se alcanzan trepando desde la calle (el alero más bajo está a 4,2 m y se trepa hasta 3,8): se sube
  con acero.
- Anclas fijas: los tres faroles de la plaza y, desde L9, cuatro en el barrio (dos en la vereda norte de la calle y dos
  detrás de la hilera sur).
- **Brecha (L9):** un muro viejo de ladrillo cierra el callejón entre las casas (−24, 40) y (−36, 40), con un carro de
  hierro delante. Empujando el carro con acero desde la calle (−29,5, 33,6) el muro cae y el callejón lleva atrás de las
  casas sin subir al techo. En la calle hay dos cajones con flejes de hierro (cobertura que se empuja y se tira).
  `npm run brecha` lo prueba. Sin WebGPU no hay muro (el callejón queda abierto). El arte del muro y sus estados son G3.
