---
id: FG4
dueño: Gabi
tipo: vfx
prioridad: alta
estado: hecho
relacionadas: [G4, L67, GE10]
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
- 2026-12-17 — Gabi — Hecho, aprobado por Gabi; falta que Fabri y Lucho miren las capturas (`out/fg4/comp.png`: antes y después, de día y de noche,
  en la plaza, Kredik Shaw y el patio; se generan con el laboratorio y no se suben).
  1) `weather.js`: `srgb()` lee los números como colores de pantalla (`THREE.SRGBColorSpace`). Los 32 colores de FG3 se convirtieron para que se vean
     igual: comparado píxel por píxel, de día y en Kredik idéntico; de noche la diferencia es la misma que entre dos cargas (las nubes son al azar).
  2) `post.js`: sin la saturación 0,8 pareja. Lo gris se apaga un poco (0,78) y lo saturado, la alomancia, gana (1,12); luces cálidas contra sombras
     frías (`GRADE` arriba del archivo). Sin LUT ni pasada extra: va en el mismo `CustomToneMapping`. No es un color por hora porque eso pide
     recompilar todos los materiales al cambiar la hora; con luces y sombras la noche (casi toda sombra) queda azul y gris sola.
  3) Pedido de Gabi al probar, en `night-mist.js` (su FG3): nubes de bruma 30 % más densas; las altas siguen la altura de la cámara al volar, llegan
     a 34 m, son más grandes y nunca se deshacen del todo (sin claros); las bajas se borran al volar alto (desde arriba eran nubecitas sueltas).
  No se corrió `npm run check` (Gabi pidió no correrlos salvo que ella lo pida).
- 2026-12-17 — Gabi — Cerrada y mergeada a `develop` con su aprobación; la prueba de Fabri y Lucho queda en GE10.
