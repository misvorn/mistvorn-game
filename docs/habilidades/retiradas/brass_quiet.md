---
id: brass_quiet
nombre: Sosiego
metal: latón
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto: F18
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Sosiego (`brass_quiet`)

## Qué hacía en Godot

> Pasiva: con latón encendido no llamás la atención y apagás las ganas de pelear. Guardias, soldados, koloss y espectros te notan desde la mitad de distancia; a 8 m los enemigos te pegan un 25 % menos seguido, y un guardia que provocaste se olvida de vos en la mitad del tiempo.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_QUIET = 0.5` — Sosiego: te ven desde la mitad de distancia
  - `BRASS_QUIET_AURA = 8.0` — y a esta distancia (m) te pegan menos seguido
  - `BRASS_QUIET_ATTACK = 0.75` — los golpes, este tanto de seguido
  - `BRASS_QUIET_PROVOKED = 0.5` — un guardia que provocaste se olvida en la mitad del tiempo

## En la web

Sí (L36, `src/allomancy/brass-skills.js`). Pasiva (con puntos y latón encendido): los soldados y los alománticos te ven desde la mitad de distancia, a 8 m sus golpes tardan ×1/0,75 y un soldado que provocaste se olvida en la mitad del tiempo (`PLAYER_AURA` en `npc.js`).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L36 | hecha |
| Gesto (F) | F18 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
