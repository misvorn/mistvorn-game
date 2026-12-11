# Primera misión de H3: tres opciones (F40)

Elegida: **C. El registro** (ver el final). No hay nada implementado. Lo que H3 pide está en `PLANIFICACION_DESARROLLO.md` (24.6): una misión chica y completa, de la entrada al cierre,
sola o de a cuatro, con alturas, interior, pelea, algo que se rompe, una decisión con consecuencia, recompensa y guardado.

Las tres son de noche, con bruma blanca y gris, y reintento desde el último punto. Los desafíos por metal (F39) van antes: cuando empieza la misión, quien juega ya sabe
usar cada metal. Se arranca con unas 100 monedas para toda la historia, así que una misión debería gastar entre 10 y 15.

## A. La primera noche

Kelsier lleva al grupo a cruzar Luthadel de noche, por arriba, por primera vez.

- **Objetivo:** llegar a la muralla siguiendo a Kelsier y volver con lo que hay escondido ahí.
- **Pasos:** salir de la tienda de Clubs → seguirlo por los techos → cruzar un vacío con farolas y rejas → esperar a que pase una patrulla → tomar el paquete → los
  descubren dos lanzamonedas → volver por otro camino.
- **Decisión:** pelear o perderlos en la bruma. Si los pierden, la guardia no refuerza la zona en la misión siguiente.
- **Metales:** acero, hierro, peltre y estaño. **Dura:** 10 a 12 minutos.
- **Falta:** techos con colisión en todo el camino (hoy solo los seis del barrio), un aliado que guíe y espere, Kelsier (modelo, gestos, textos).
- **A favor:** es la fantasía del juego en estado puro. **En contra:** casi no hay interior ni destrucción, y en `HISTORIA.md` a Kelsier lo dan por muerto y vuelve más adelante:
  habría que cambiar la historia.

## B. La fuga por los tejados

El arranque escrito en `HISTORIA.md`: la patrulla persigue al grupo, lo atrapa y lo manda al foso.

- **Objetivo:** escapar; y después de que los atrapen, fugarse del foso de ceniza.
- **Pasos:** persecución por los techos → el grupo queda rodeado (los atrapan siempre) → foso, sin monedas ni frascos → encontrar metal en el piso → abrir la reja tirando o
  empujando → salir a la bruma → Sazed los encuentra.
- **Decisión:** liberar a los otros presos (más ruido y más guardias) o salir callados. Los liberados aparecen después en el taller.
- **Metales:** acero y hierro; peltre o estaño si encuentran el frasco. **Dura:** 12 a 15 minutos.
- **Falta:** techos con colisión, enemigos que persigan por arriba, la captura, el foso con gente y con la empalizada sólida, Sazed.
- **A favor:** es el comienzo de verdad, y quedar sin monedas enseña a mirar el entorno. **En contra:** son dos lugares nuevos por terminar, y perder a la fuerza al principio
  choca con la idea de exigente pero justo.

## C. El registro (recomendada)

Un Buscador del Ministerio va casa por casa y esta noche le toca a la tienda de Clubs, con el grupo adentro.

- **Objetivo:** que el Ministerio no encuentre el taller.
- **Pasos:** aviso en el sótano → subir a los techos del barrio y ver por dónde vienen (estaño, bronce) → elegir → resolver → volver antes de que Clubs cierre → recompensa.
- **Decisión:** **esconder** (nube de cobre, señuelo, apagar los metales cuando pasa el Buscador) o **cortarles el paso** (tirar el muro del callejón con el carro y pelear en la brecha).
  Si se esconden, el Buscador sigue vivo y vuelve en otra misión. Si pelean, hay más soldados en el barrio.
- **Enemigos:** un Buscador, cuatro soldados y un lanzamonedas; con más jugadores, más soldados.
- **Metales:** los ocho sirven y ninguno es obligatorio. **Dura:** 8 a 10 minutos.
- **Falta:** lo común de abajo y Clubs (puede arrancar con un monigote y texto).
- **A favor:** pasa entera en la zona de referencia, que ya tiene los seis techos sólidos, el taller con sótano, el muro que se rompe, los faroles y los enemigos hechos. Se puede ganar
  peleando o sin pelear. **En contra:** es menos espectacular que cruzar la ciudad; lo compensa empezar por los techos.

## Comparación

| | A. Primera noche | B. Fuga | C. El registro |
|---|---|---|---|
| Alturas y movimiento | Muy fuerte | Fuerte | Media |
| Interior | No | Foso | Taller |
| Destrucción que cambia algo | No | La reja | El muro del callejón |
| Más de una forma de ganar | Dos | Dos | Dos bien distintas |
| Lugares por terminar | La ciudad por arriba | Techos y foso | Ninguno |
| Respeta la historia escrita | No del todo | Sí | Sí (tramo 2) |
| Trabajo nuevo | Alto | El más alto | El más bajo |

**Por qué C:** H3 tiene que probar que todo funciona junto, y el riesgo grande es la red, no el mapa. Conviene no sumarle ciudad nueva. B queda como la segunda misión y A, como la
primera de Kelsier.

## Lo que falta en las tres

| Sistema | Hoy | Quién |
|---|---|---|
| Pasos de misión, objetivo en pantalla, cierre y recompensa | No hay. En Godot hubo una versión (`quest_log.gd`) | Lucho; Gabi la pantalla |
| Conversación con opciones | No hay en la web | Lucho; Gabi el texto |
| Horario con bruma solo de noche | Día y noche se eligen a mano; la bruma no depende de la hora | Lucho; Gabi el aspecto |
| Volver al último punto, no al inicio de Luthadel | El guardado existe, el punto no | Lucho |
| Guardias que sospechan y buscan | L87, sin empezar | Lucho |
| Cooperativo de 2 y 4 | Solo se ven las posiciones (`RED.md`): faltan enemigos, golpes, metales y lo que se rompe | Lucho; los tres prueban |
| Unas 100 monedas en la historia | Se arranca con 1000 (`COIN.START`) | Lucho |

## Qué hay que decidir

Cuál de las tres. La elección es de los tres (cambia en qué trabaja cada uno); con eso se parte en tareas.

**Elegida (2026-12-11, los tres): C. El registro.** Lo siguiente es partirla en tareas a partir de "Lo que falta en las tres".
