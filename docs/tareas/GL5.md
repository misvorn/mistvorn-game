---
id: GL5
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
relacionadas: [LG6, LG7, LG10]
---
## Qué hay que hacer
Revisar los toques chicos que hizo Gabi en la lógica al hacer los efectos (LG6, LG7 y LG10), ya en develop, y
confirmarlos o cambiarlos:

1. **Pasiva de estaño** (`senses.js`, `EAR_THROUGH = false`): Gabi no quiere que la pasiva (Sentidos agudos) deje ver a
   nadie a través de las paredes; eso queda para las activas (Marca y Sentidos extremos). Si estás de acuerdo, hay que
   ajustar el texto de `tin_senses` y la estación "Sentí a alguien a través del muro".
2. **`tin-skills.js`**: `ownTrail` (el efecto dibuja el Rastro y la lógica deja de dibujar la cinta), `trailPaths`
   (de dónde salen las huellas) y `sightDelay` (los Sentidos extremos esperan 0,7 s antes de mostrar a través de las
   paredes, mientras giran las brumas).
3. **`npc.js`**: solo se exportó `STATE_LABELS`, para el marco del blanco.
4. **Marco del blanco** (`target-frame.js`): qué habilidad pone cada estado (`STATE_SKILL`, para el ícono) y qué hace
   cada uno (`STATE_INFO`, el cartel al pasar el mouse). Los escribió Gabi a ojo: Furia → Arenga, Avaricia → moneda,
   Aturdido → Embestida, y los textos. Corregir lo que no coincida con la lógica.

## Cuándo está hecha
Cada punto confirmado o cambiado por Lucho, con su nota acá.

## Notas
- 2026-12-12 — Gabi — Creada por Gabi para Lucho al mergear LG4 a LG11 a develop.
