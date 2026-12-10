---
id: zinc_contagion
nombre: Contagio emocional
metal: cinc
tipo: pasiva
alcance: activa (a confirmar)
nivel_godot: 16
lógica:
gesto: F17
vfx:
integración:
---
# Contagio emocional (`zinc_contagion`)

## Qué hacía en Godot

> Pasiva: la Ira y el Pánico que pongas en un NPC se pasan a los que están a 6 m, con la mitad de duración. La ira pelea en cadena y el miedo se vuelve una huida en masa.

## Antecedente en la rama `godot`

- Árbol: nace de `zinc_fury`. Se desbloqueaba con el metal en nivel 16 (`legacy_level`).
- Gesto: Pasiva: sin gesto propio (al encender el metal, el gesto general `burn_focus` o `pewter_flex`).
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `ZINC_CONTAGION_RADIUS = 6.0`
  - `ZINC_RANGE = 25.0`
  - `ZINC_PER_LEVEL = 0.15`

## En la web

Sí (L35, `src/allomancy/zinc-skills.js`). Pasiva (con puntos): la Ira y el Pánico pasan a los NPC a 6 m del primero, con la mitad de duración.

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L35 | hecha |
| Gesto (F) | F17 | no aplica: pasiva, solo el gesto de encender el metal (a confirmar por Fabri) |
| VFX (G) | | pendiente |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas

## Plan v2 (L72)

Contagio (activa): Propaga a los cercanos la emoción que el blanco ya tiene. Recarga 30 s. Deja 1 carga.
Adapta: `zinc_contagion` (era pasiva, retirada de la lógica en L71). Sin lógica hasta L83; gesto LF7, VFX LG7. Estado: próximamente.
