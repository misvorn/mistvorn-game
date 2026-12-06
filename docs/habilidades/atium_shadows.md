---
id: atium_shadows
nombre: Sombras del futuro
metal: atium
tipo: activa
alcance: pausada
nivel_godot: 1
lógica:
gesto:
vfx:
integración:
---
# Sombras del futuro (`atium_shadows`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Un toque: 5 s quemando atium. Ves la sombra de dónde va a estar cada uno, esquivás los golpes de quien no quema atium, tus monedas buscan el blanco y tus golpes no se bloquean (45 % de crítico; 70 % avivando). El atium se gasta solo mientras dura.
> Recarga: 20 s. Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de la raíz del metal. Se desbloqueaba con el metal en nivel 1 (`legacy_level`).
- Gesto: Sin gesto: `AtiumPowers._shadows` solo hace el pulso del atium.
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_SHADOWS_TIME = 5.0`
  - `ATIUM_SHADOWS_COOLDOWN = 20.0`
  - `ATIUM_COST = 2`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | | pendiente |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
