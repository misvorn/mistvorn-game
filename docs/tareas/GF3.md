---
id: GF3
dueño: Fabri
tipo: gesto
habilidad: zinc_provoke
prioridad: media
estado: no hecho
relacionadas: [LG7]
---
## Qué hay que hacer
Que los gestos de Provocar (`zinc_provoke`) y de la Arenga (`zinc_rally`) se distingan a simple vista. Hoy, en
`skill-poses.js`, Provocar son dos golpes al pecho y abrir los brazos ("vengan"), y la Arenga es un puño al pecho y
levantarlo al cielo ("conmigo"). Jugando, Gabi los ve parecidos (los dos arrancan con el puño al pecho y duran 1,7 s).

Lo que ya cambió en el efecto (LG7, 2026-12-12), para acompañarlo:
- Provocar: un golpe de aire chico en la boca y un hilo rojo que sale disparado de ella a cada provocado. Es un desafío
  para afuera, hacia los enemigos.
- Arenga: la bruma roja sube de ella como una columna, y de ahí baja una corona a cada aliado y a ella. Es un llamado
  hacia arriba, para los suyos.

Propuesta a criterio de Fabri: Provocar más hacia adelante y agresivo (mentón arriba, brazos abiertos hacia el frente,
un paso al frente), sin el puño al pecho; la Arenga hacia arriba (puño o brazo al cielo, mirando a los costados a los suyos).

## Cuándo está hecha
Usando una y otra en `?sala=prueba-cinc`, se distinguen por el cuerpo aunque no se vea el efecto. Lo prueba Fabri y lo
aprueba Gabi, que lo pidió.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Fabri al hacer los efectos de cinc (LG7).
