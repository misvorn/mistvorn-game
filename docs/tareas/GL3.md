---
id: GL3
dueño: Lucho
tipo: lógica
habilidad: iron_well
prioridad: media
estado: no hecho
relacionadas: [L78, LG4]
---
## Qué hay que hacer
Ajustar el Pozo gravitatorio (`iron_well`, L78) según lo que vio Gabi al hacerle el efecto (LG4, ticket 4):

1. **Dónde se abre:** hoy se abre donde pega la mira, hasta 30 m (o a ~18 m en el aire), y atrae lejos del personaje,
   lo que se siente raro. Para Gabi tiene que abrirse cerca: como mucho a 2 o 3 m delante del personaje.
2. **Daño al juntarse:** que los enemigos y objetos de metal que llegan al centro o chocan entre ellos ahí se hagan daño
   (hoy solo se juntan). Es un poder definitivo: tiene que pegar.
3. **Que tarde en atraer:** que el Pozo empiece a atraer a los personajes a los 0,5 s de usarlo (no al instante) y llegue a
   su fuerza completa al 1,5 s, que es cuando el efecto termina de formarse.
4. Si es posible, un evento al chocar (por ejemplo `impact` con el NPC y el punto, o un `events` 'wellHit'), para que el
   efecto de las chispas salga justo en el golpe; mientras tanto el efecto lo detecta por la distancia al centro.

## Cuándo está hecha
El Pozo se abre a 2-3 m delante y lo que junta se lastima al llegar o chocar. Lucho lo prueba con
`?test&probar=iron_well&soldados=3` y Gabi lo ve con su efecto.

## Notas
- 2026-12-10 — Gabi — Creada por Gabi para Lucho. El efecto (agujero negro de bruma y chispas metálicas en los choques) va
  en LG4; no depende de esto. En LG4 se sacó la esfera gris provisoria (`wellMark`) de `iron-skills.js`: la reemplaza el
  efecto.
