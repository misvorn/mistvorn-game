---
id: LG8
dueño: Gabi
tipo: vfx
prioridad: media
estado: no hecho
relacionadas: [L81, LG3, LF8, G18]
---
## Qué hay que hacer
VFX de cobre (reemplaza G18): `copper_cloud` (como el smoke de Jett de Valorant: para quien la lanza, una nubecita de cobre como arena en el aire y se ve todo perfecto; los aliados ven siluetas adentro; los NPC ven humo), `copper_vanish` (invisibilidad estilo Rikimaru en Dota 1, para quien lo usa y para el aliado), `copper_decoy` (clon de sombra tipo Naruto: silueta de cobre para vos y aliados, réplica real para los NPC; explota al romperse), `copper_mirror` y `copper_step` (estela de cobre de 5 s con partículas, que se vea que cura y recarga).

## Cuándo está hecha
Cada una con su efecto y la diferencia entre lo que ven el jugador, los aliados y los NPC se entiende. Gabi lo prueba.

## Tickets
Uno por poder; Gabi los prueba todos juntos y dice qué cambiar. Push recién con todos en `[x]`.
- [ ] `copper_cloud` (Nube). A prueba.
- [ ] `copper_vanish` (Desvanecerse). A prueba.
- [ ] `copper_decoy` (Señuelo y explosión). A prueba.
- [ ] `copper_mirror` (Espejo). A prueba.
- [ ] `copper_step` (Paso de humo). A prueba.

## Notas
- 2026-12-09 — Lucho — Creada por Lucho para Gabi, del plan de habilidades v2 (`docs/habilidades/PLAN_V2.md`). No bloquea: se puede arrancar disparando el efecto a mano y engancharlo al integrar. Contrato: `skill_id → efecto por evento` (`cast:start`, `cast:hit`, `cast:end`, `impact`); sin entrada, destello genérico. Colores por metal: los de `metals.js`.
- 2026-12-11 — Fabri — Mi parte (LF8) ya está en `develop`, con efectos provisionales de cobre (FG3).
- 2026-12-11 — Lucho — Revisión: se cierran acá los provisionales de este metal que dejó F34/FG3 en `vfx.js`; FG3 ya no los cubre.
- 2026-12-11 — Gabi — Pasada "sutil y con bruma" (Gabi, a criterio): la Nube mucho más tenue y con motas de cobre como arena que flotan (para quien la lanza se ve a través); Desvanecerse suma el aire que tiembla donde está; el Señuelo más bruma que cuerpo; la explosión sin rayitas; la estela del Paso con motas que suben (cura y recarga). Sala `?sala=prueba-cobre`.
