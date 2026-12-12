---
id: GL8
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [FG2, GL5]
---
## Qué hay que hacer
Que la embestida (`lunge`) del soldado llegue más lejos: hoy falla sola y no es una amenaza (Gabi, jugando la sala de golpes).

Medido en el laboratorio (soldado de la sala, en fácil, 2026-12-12):
- La usa de 3 a 4,5 m (`from`/`to` en `ATTACKS`, `guard.js`), pero a un jugador **quieto** le pega a 3 y 3,5 m y le erra a 4
  y a 4,4 m: el paso avanza 1,4 m (`step: 9` × `active: 0.15`) y la lanza llega a 2,6 m.
- Caminando a 1,7 m/s hacia atrás o de costado, desde 3,5 m, también falla: la dirección se fija al empezar la carga.

A criterio de Lucho: más `step` o `active`, más `reach`, o seguir apuntando durante la primera parte de la carga. Que
siga siendo esquivable con la voltereta y que el parry la frene.

La zona del piso (`attackZone`, `vfx.js`) ya se dibuja con `reach + step × active` y `width`: si cambian esos números, se
alarga sola. Si la dirección pasa a seguirte durante la carga, avisar a Gabi: hoy la zona queda fija.

## Cuándo está hecha
A un jugador quieto le pega en todo el rango en que la usa, caminar hacia atrás no alcanza para salvarse, y esquivar a
tiempo o hacer parry sí. Lo aprueba Gabi, que lo pidió.

## Cómo probarla
`?sala=prueba-golpes`, estación Embestida (la 3; se pasa con 7). Con `&poder=max`, en difícil.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Lucho al hacer los efectos de FG2.
