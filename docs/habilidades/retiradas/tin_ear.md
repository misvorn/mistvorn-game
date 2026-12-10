---
id: tin_ear
nombre: Oído agudo
metal: estaño
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 8
lógica: L34
gesto: F16
vfx:
integración:
estado: retirada
retirada: L71 (2026-12-09), plan v2. Código en git: commit eefb0a9
---
# Oído agudo (`tin_ear`)

## Qué hacía en Godot

> Pasiva: con estaño quemando «oyes» a la gente cercana (hasta 22 m, más si avivas). Si la ves de frente, solo se remarca su silueta con un borde tenue. Si una pared te la tapa, ves una estela de humo sin forma definida que sale de donde estaba hace 0,5 s.

## Antecedente en la rama `godot`

- Árbol: nace de `tin_senses`. Se desbloqueaba con el metal en nivel 8 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - (ninguna propia)

## En la web

Sí (L34, pasiva; `senses.tin.ear`). Con estaño quemando, la gente a 22 m (30 avivando): de frente, un borde tenue; tras una pared, humo de donde estaba hace 0,5 s. Sin la pasiva el estaño no muestra a nadie (solo aparta la niebla).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L34 | hecha |
| Gesto (F) | F16 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
