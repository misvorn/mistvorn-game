---
id: FG4
dueño: Gabi
tipo: vfx
prioridad: alta
estado: no hecho
relacionadas: [G4, L67]
---
## Qué hay que hacer
**Color.** 1) `src/world/weather.js`: `srgb = (r, g, b) => new THREE.Color().setRGB(r, g, b)` toma los valores como lineales y lava los colores del cielo, la niebla y la luz; pasar `THREE.SRGBColorSpace` como cuarto argumento (o `setStyle`). 2) `post.js`: la saturación global 0,8 y el contraste 1,1 apagan todo; probar un grading por hora (día de ceniza rojizo y cálido, noche azul y gris con la bruma) con una LUT, dejando el color fuerte para la alomancia.

## Por qué
"Mundo apagado, el color lo pone la alomancia" está bien como idea, pero hoy todo queda gris parejo. Los juegos con buena imagen apagan el mundo con contraste de valores (luces cálidas contra sombras frías), no bajando la saturación de todo.

## Cuándo está hecha
Capturas antes y después de día y de noche en la plaza, Kredik Shaw y el patio; aprobadas por Fabri y Lucho.

## Librería sugerida
`LUT3DEffect` de [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) o una LUT leída dentro de `CustomToneMapping` (sin costo extra). LUTs: armar en Photoshop/Resolve sobre una captura.

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel. Prioridad 1 de las de imagen: es barata y cambia todo.
