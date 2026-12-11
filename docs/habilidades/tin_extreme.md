---
id: tin_extreme
nombre: Sentidos extremos
metal: estaño
tipo: activa
alcance: activa (a confirmar)
nivel_godot: 20
lógica: L34
gesto: F16
vfx:
integración:
---
# Sentidos extremos (`tin_extreme`)

## Qué hacía en Godot

> Un toque: durante 12 s ves a todos los que estén hasta 45 m. De frente, se remarca su silueta; detrás de paredes, un humo más marcado que con Oído agudo, en tiempo real.
> El estaño arde mientras dura.
> Recarga: 35 s.

## Antecedente en la rama `godot`

- Árbol: nace de `tin_ear`. Se desbloqueaba con el metal en nivel 20 (`legacy_level`).
- Gesto: clave `extreme_senses` → `["looking_around_mx", 0.05, 0.85, 0.35]` (clip, desde, hasta, golpe…) (compartido con otras habilidades)
- Constantes (`scripts/progression/skill_tree.gd`, en nivel 1):
  - `EXTREME_TIME = 12.0`
  - `EXTREME_COOLDOWN = 35.0`

## En la web

Sí (L34, `src/allomancy/tin-skills.js`). Un toque (el estaño arde 12 s): 12 s viendo a todos a 45 m, en tiempo real (sin retraso) y con más humo que el Oído agudo. Recarga 35 s.

Gesto, efecto y sonido (LF8, LF9): todo se calla, revienta en bruma de plata y queda un aura de hebras finas que suben mientras dura (la
referencia es el Ultra Instinto), transparente para no tapar la vista. Arpa. No esquiva sola: es solo gesto y efecto. El efecto
es provisional hasta que Gabi lo vea (LG6).

## Componentes

| Parte | Tarea | Resolución |
|---|---|---|
| Lógica (L) | L34 | hecha |
| Gesto (F) | F16, LF8 | Rehecho en LF8 (`src/character/skill-poses.js`) |
| VFX (G) | LG6 | provisional, hecho en LF8 |

Una parte se resuelve con su tarea `hecho`, o anotando acá que reutiliza otra habilidad o que no aplica (acordado
por su dueño). Con las tres resueltas, la skill `tarea` crea la integración.

## Notas
