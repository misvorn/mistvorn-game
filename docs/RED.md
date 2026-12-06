# Experimento de red (L10)

Primer experimento de red de H1 (PLANIFICACION, sección 24.4): dos clientes y autoridad sobre el movimiento del
jugador, medido hasta 4. No es la red del juego: sirve para conocer los riesgos antes de diseñarla.

## Qué se hizo

- **Relevo** (`tools/red-relay.mjs`): va dentro del servidor de Vite (`npm run dev` y el de los chequeos). Cada
  cliente manda mensajes con `POST /red/send` y todos los reciben por `GET /red/stream` (eventos del servidor).
  Sin dependencias nuevas. Rechaza mensajes de más de 2 KB o que no sean JSON.
- **Cliente** (`src/net.js`, solo con `?red`):
  - manda la posición de su jugador 20 veces por segundo;
  - dibuja a los demás como cápsulas azules, interpoladas 100 ms atrás para que se muevan parejo;
  - mide la ida y vuelta con un ping por segundo.
- **Autoridad: del cliente.** Cada uno manda sobre su jugador y el relevo no valida nada.
- **Contador:** con Ctrl+F3 aparece "red: N jugadores, ping X ms".

## Cómo probarlo

- **Una sola PC:** `npm run dev`, abrir `http://localhost:5173/?red` en dos pestañas o ventanas de Edge y moverse en
  una mirando la otra.
- **Dos PCs en la misma red:** `npm run dev -- --host`, y en la otra PC abrir `http://<IP de la primera>:5173/?red`.
- **Automático:** `npm run red` (también entra en `npm run check`) abre 2 y 4 clientes sin pantalla y mide.

## Resultados (2026-12-06, PC de Lucho, todo en la misma máquina)

| Clientes | Se ven | Ping (prom. / máx.) | Atraso del fantasma en movimiento | Quieto |
|---|---|---|---|---|
| 2 | 1 de 1 | 2 / 2 ms | 0,37 m a 2,3 m/s (máx. 0,41) | 0,000 m |
| 4 | 3 de 3, los 4 | 3 / 3 ms | 0,36 m a 2,4 m/s (máx. 0,39) | 0,000 m |

El atraso es de unos 0,15 s: los 100 ms de interpolación más el envío cada 50 ms. A 9 m/s (esprintando) serían unos
1,4 m. Quieto, el fantasma se junta exacto con el jugador.

**No medido todavía:** dos PCs distintas, wifi, latencia o pérdida simuladas, ni redes distintas (por internet).

## Riesgos y propuesta

1. **Autoridad del cliente: cualquiera puede mentir dónde está.** Sirve entre amigos para probar. Para el cooperativo,
   que un cliente (el anfitrión) o un servidor sea la autoridad de lo compartido (enemigos, objetos, destrucción) y
   valide lo que mandan los demás. La planificación pide validar acciones y recompensas desde las primeras pruebas.
2. **Transporte HTTP: un POST por mensaje.** Anda en la misma red, pero sobre internet suma latencia y tráfico. Para
   seguir: WebSocket (un servidor chico de Node) o WebRTC entre jugadores, con el anfitrión como autoridad.
3. **Solo viaja la posición.** Falta el estado (animación, metales, empujes), los objetos movidos por alomancia y la
   física compartida. Lo más difícil: la física con three-avbd corre en la GPU de cada cliente y no es determinista
   entre máquinas. Lo que se rompe tiene que decidirlo uno (la autoridad) y mandarse el resultado, no simularse en
   cada cliente.
4. **Atraso visible a alta velocidad:** el atraso crece con la velocidad (unos 0,15 s); volando con acero a 30 m/s
   serían unos 4,5 m. Hace falta extrapolar con la velocidad, o achicar el atraso cuando la red lo permite.
5. **El relevo vive en Vite:** el juego compilado (`dist/`) servido por otro lado no tiene red. Una versión publicada
   necesita su propio servidor.

## Lo que sigue (propuesta, no aprobado)

Una tarea de H2 con WebSocket y un anfitrión con autoridad sobre un combate de prueba. Medir en dos PCs y con
latencia simulada antes de diseñar el resto.
