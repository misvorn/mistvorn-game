# Desafíos por metal (F39)

El primer loop del juego: ocho pruebas cortas, una por metal, que enseñan a jugar. Diseño y datos, de Fabri; el modo que las corre es L91
(Lucho) y cómo se ven, G23 (Gabi). Los datos están en `src/levels/challenges.js`; el fantasma, en `src/levels/ghost.js`.

## La idea

Referencia: Celeste. De ahí se toma el principio, no el contenido: cada prueba es **una sola idea**, entra entera en la pantalla, se entiende sin
leer y se pierde por algo que hiciste vos. Como volver a empezar no cuesta nada, puede ser exigente sin ser injusta.

- **Dura poco:** entre 5 y 40 segundos. Si hace falta más, son dos desafíos.
- **Se gana con el objetivo, no con la medalla.** Cumplirlo una vez abre el siguiente; las medallas son para volver.
- **Todos al mínimo** (cada habilidad en nivel 1): el tiempo mide a quien juega, no a sus puntos.
- **Sin castigo:** perder no quita monedas, frascos ni experiencia.

## Los ocho

Cada uno usa una estación de F35, con su lugar, sus enemigos y su objetivo difícil, que ya se jugó y se puede cumplir.

| # | Metal | Dónde | Objetivo | Se pierde si | Qué enseña | Oro / plata / bronce |
|---|---|---|---|---|---|---|
| 1 | Acero | La fundición | Subí al techo empujando los lingotes | — | Lo fijo te mueve a vos | 6 / 10 / 20 s |
| 2 | Hierro | La cantera | Cruzá los pórticos sin tocar el piso | Tocás el piso | Enganchar, soltar, volver a enganchar | 8 / 12 / 20 s |
| 3 | Peltre | El cuartel | Llevate a tres de una sola embestida | Embestís y son menos | Primero la línea, después la fuerza | 4 / 7 / 15 s |
| 4 | Estaño | Los callejones | Llegá al aro sin que te vean | Te ven | Mirar antes de moverse | 16 / 24 / 40 s |
| 5 | Cinc | La revuelta | Contagiá la furia a tres de una vez | Contagiás a menos | Una emoción en el lugar justo | 5 / 9 / 18 s |
| 6 | Latón | El salón Venture | Rendí a los dos sin matar a ninguno | Matás a uno | Cuándo dejar de pegar | 12 / 20 / 35 s |
| 7 | Cobre | El refugio | Que el señuelo aturda a dos | Explota con menos | Elegir a quién miran | 10 / 15 / 25 s |
| 8 | Bronce | El cantón | Tu primer golpe, al Nacido de la bruma | Le pegás a otro | Saber quién es quién | 12 / 18 / 30 s |

Morir siempre pierde. El orden va de moverse (1 y 2) a pegar, mirar, manejar a otros, esconderse y leer.

**Los tiempos son provisorios.** Se fijan jugando: oro, lo que hace Fabri en una buena después de unos 20 intentos; plata, 1,5 veces eso; bronce, 2,5.

**Medido en el juego** (`node tools/challenges-check.mjs --jugar`, 2026-12-11, PC de Fabri): los ocho se pueden ganar al primer intento, ninguno empieza ganado ni perdido, y volver a
empezar tarda entre 7 y 244 ms; con el aviso de 0,35 s, 0,6 s en el peor caso. El bot salta de lugar para llegar a los enemigos, así que sus tiempos no sirven para las medallas, salvo en hierro,
donde hace todo el camino con las teclas: 5,7 s. Por eso hierro bajó de 14 / 19 / 30 a 8 / 12 / 20. En estaño el bot esperó cada ronda y tardó 140 s: los 16 s del oro son lo más dudoso de la
tabla, hay que ver jugando si se llega.

**El bronce mezcla a los enemigos de lugar en cada intento.** Si no, al segundo intento ya sabés dónde está el Nacido y el metal sobra.

## Reintento instantáneo

- Desde que perdés hasta que volvés a manejar a Vin pasa **menos de 1 segundo**: 0,35 s de aviso (dos o tres palabras: "Te vieron") y el resto, volver a armar.
- Perder reinicia solo, sin botón ni menú. La tecla de reiniciar (8) lo hace en el acto, en cualquier momento.
- La cámara vuelve mirando al objetivo y no hay pantalla de carga ni cuenta regresiva.
- El reloj arranca con la **primera tecla**, no antes: leer y pensar es gratis.
- Al ganar, la medalla y el tiempo aparecen sin frenar el juego; reiniciar es la misma tecla.

## Fantasma

Tu mejor intento corre con vos, como una silueta de bruma que no choca ni la ven los enemigos. Es barato: guarda 10 posiciones por segundo
(30 kB el más largo, dos minutos) y no simula nada. Va en los cinco donde importa el camino: acero, hierro, peltre, estaño y cinc. En bronce no tiene sentido (los
enemigos cambian de lugar) y en latón y cobre manda lo que hacen los enemigos.

`ghost.js` graba y devuelve la posición; todavía no se dibuja.

## Qué queda para cada uno

- **L91 (Lucho):** el modo. Al elegir un desafío: `level.setPower('min')`, `level.go(c.station)`; en bronce, los enemigos pasan por `c.foes`. Cada cuadro, `won(c, level.S)` y
  `lost(c, level.S)`; al ganar, `medal(c, segundos)`. Guardar por desafío el mejor tiempo, la medalla y el fantasma. Las reglas comunes están en `RULES`.
- **G23 (Gabi):** medallas, reloj, aviso de derrota y silueta del fantasma. El reloj y el aviso no tapan el centro de la pantalla.
- **Fabri:** tiempos, orden y textos, jugando.

## Cómo sabemos que anda

1. Alguien que nunca jugó termina los ocho sin que nadie le explique nada.
2. De perder a volver a jugar pasa menos de 1 s, medido.
3. Quien pierde dice por qué perdió sin mirar el cartel.
4. Dan ganas de volver por la medalla: al menos tres intentos seguidos sin que se lo pidan.
