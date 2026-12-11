---
id: LF9
dueño: Fabri
tipo: otra
prioridad: baja
estado: hecho
relacionadas: [L76, L79, L83]
---
## Qué hay que hacer
Sonido de las habilidades nuevas: lanzar, impactar y terminar de cada una, por familia (monedas, tirones de hierro, peltre, emociones de cinc y latón, humo de cobre, pulso de bronce), a partir de los eventos `cast:start`, `cast:hit`, `cast:end` e `impact`. Sonido de acciones, movimiento y combate es tuyo (ver tu referencia en PLANIFICACION). Lo ambiente ya existe (L67, procedural).

## Cuándo está hecha
Cada familia suena y no se pisa con el ambiente. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios). Baja: se hace cuando haya lógica.
- 2026-12-10 — Fabri — Hecha, falta que Fabri la pruebe. Los 8 metales tienen su sonido al empezar, salir, terminar y pegar
  (`src/audio/cast-sounds.js`), sacado de los eventos: las habilidades nuevas van a sonar solas cuando L76-L84 los emitan. Se
  puede hacer ahora porque el sonido es por familia y no por habilidad. Sin sonido propio: las monedas, empujar, tirar y el enganche del Columpio, que ya lo tienen, y el golpe de acero y peltre (F32). Nada queda
  en loop. Se escuchan en el panel º (Gestos) y en `?sonidos`.
- 2026-12-10 — Fabri — Los sonidos sintetizados no gustaron: ahora cada metal es un instrumento grabado (VSCO 2, CC0) y cada habilidad un
  motivo corto propio, todo en la misma escala (`src/audio/notes.js`): acero campanitas, hierro chelos pellizcados, peltre
  timbales, estaño arpa, cinc violines temblando, latón cornos, cobre marimba y bronce campana. Se sacó todo el sonido de la Lanza
  (recetas, grabaciones y `?sonidos`).
- 2026-12-10 — Fabri — Probada: le gustaron los instrumentos de cada metal. Aprobado.
- 2026-12-11 — Fabri — En `develop`.
