---
id: LF9
dueño: Fabri
tipo: otra
prioridad: baja
estado: no hecho
relacionadas: [L76, L79, L83]
---
## Qué hay que hacer
Sonido de las habilidades nuevas: lanzar, impactar y terminar de cada una, por familia (monedas, tirones de hierro, peltre, emociones de cinc y latón, humo de cobre, pulso de bronce), a partir de los eventos `cast:start`, `cast:hit`, `cast:end` e `impact`. Sonido de acciones, movimiento y combate es tuyo (ver tu referencia en PLANIFICACION). Lo ambiente ya existe (L67, procedural).

## Cuándo está hecha
Cada familia suena y no se pisa con el ambiente. Fabri lo prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Fabri, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar con un disparo a mano y enganchar al integrar; la lógica es la tarea L indicada. Contrato: `skill_id → clip, tramo, cuadro del golpe`; sin entrada, postura neutra. Si un gesto viejo sirve, se reutiliza y se anota (no se hacen gestos ficticios). Baja: se hace cuando haya lógica.
