---
id: brass_crowd
nombre: Sosegar multitud
metal: latón
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 16
lógica:
gesto: F18
vfx:
integración:
---
# Sosegar multitud (`brass_crowd`)

## Qué hacía en Godot

> Un toque: todos los que tenés delante, hasta 10 m, se calman 6 s. Sirve para escapar o cortar una pelea grande.
> Recarga: 30 s.

## Antecedente en la rama `godot`

- Árbol: nace de `brass_quiet`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: clave `brass_crowd` → `["Push_Forward_and_Stop", 0.1, 0.9, 0.8]` (clip, desde, hasta, golpe…)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `BRASS_CROWD_TIME = 6.0`
  - `BRASS_CROWD_RANGE = 10.0`
  - `BRASS_CROWD_COOLDOWN = 30.0`

## En la web

Sin implementar.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | | pendiente |
| Gesto (F) | F18 | `mage_soell_cast_1` 0.2-0.65, golpe 0.5 (brazos abiertos; el de Godot saltaba en el aire); falta probar |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
