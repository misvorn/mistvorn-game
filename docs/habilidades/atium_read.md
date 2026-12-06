---
id: atium_read
nombre: Leer la pelea
metal: atium
tipo: pasiva
alcance: pausada
nivel_godot: 16
lógica:
gesto:
vfx:
integración:
---
# Leer la pelea (`atium_read`)

**Pausada:** el atium no tiene filosofía jugable definitiva (PLANIFICACION_DESARROLLO, sección 16). No producir.

## Qué hacía en Godot

> Pasiva: con atium encendido, el enemigo que te va a pegar (a 15 m) se marca en rojo antes del golpe, los ataques de los jefes se avisan con el doble de tiempo, y la sombra de cada enemigo te muestra dónde va a estar en 1 s.
> Cada nivel cuesta 2 puntos.

## Antecedente en la rama `godot`

- Árbol: nace de `atium_guided`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ATIUM_READ_RANGE = 15.0`
  - `ATIUM_READ_WARN = 2.0`
  - `ATIUM_READ_LOOKAHEAD = 1.0`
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
