---
id: iron_hook
nombre: Gancho
metal: hierro
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 8
lógica:
gesto: F14
vfx:
integración:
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

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F14 | `mage_soell_cast_3` 0.1-0.6, golpe 0.27 (como Godot); falta probar |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
