---
id: iron_hook
nombre: Gancho
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 8
lógica: L32
gesto: F14
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Gancho (`iron_hook`)

## Qué hacía en Godot

> Un toque apuntando a cualquier superficie fija a menos de 25 m (el mismo alcance que la moneda del clic derecho): clava una moneda ahí (gasta 1) y una soga te tira hacia ella hasta unos 28 m/s. Frenas al llegar y, durante un momento, los golpes casi no te lastiman. Sirve para trepar y cruzar entre techos sin depender de farolas.
> Recarga: 3 s.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Sin gesto propio: `start_iron_hook` clava una moneda y tira, sin `play_skill`.
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `HOOK_COOLDOWN = 3.0`
  - `HOOK_RANGE = 25.0`

## En la web

Sí (L32, `src/allomancy/iron-skills.js`). Un toque: clava una moneda en lo fijo bajo la mira (hasta 25 m, a la vista) y una soga te tira hacia ella 1,6 s (80 m/s², hasta 28 m/s); al llegar frenás a 12 m/s y durante 1 s los golpes contra el piso hacen el 70 %. La moneda se deshace a los 5 s. La soga es de prueba (G13). Recarga 3 s.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L32 | hecha |
| Gesto (F) | F14 | Coreografía propia, animada a mano (`src/character/skill-poses.js`); aprobada por Fabri |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
