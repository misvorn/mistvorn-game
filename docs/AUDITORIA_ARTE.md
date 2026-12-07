# Auditoría de arte (G1)

Fecha: 2026-12-07, sobre `develop` y la rama `godot` (worktree `../mistborn-godot`, commit c3ad63e). Cubre personajes,
props, edificios y texturas de `assets/`. Las animaciones (clips de Meshy, Mixamo y ActionForge) están en
`docs/AUDITORIA_ANIMACION.md` (F1); los efectos y el audio quedan afuera.

Decisiones: **se usa** (entra a la web casi tal cual), **se adapta** (sirve, pero hay que achicarlo o separarlo antes),
**se posterga** (sirve para algo que no es de H1/H2) y **se descarta** (no va con el estilo o está repetido).
Nada se borra de la rama `godot`: queda como fuente.

## Cómo se midió

`node tools/art-audit.mjs ../mistborn-godot/assets` lee cada `.glb`/`.gltf` y da bytes en disco, triángulos, huesos,
clips y resolución de cada textura. Los `.bin` y las texturas compartidas entre modelos se cuentan una sola vez. "En uso"
es que el nombre (o su patrón, como `Casa%s%02d.gltf`) aparece en `scripts/` o `scenes/` de Godot.

Los pesos son **sin comprimir** (sin meshopt ni Draco, texturas como están). No hay compresor en el repo y bajar uno
pide permiso; con compresión bajan más, pero ese número no está medido.

## Resumen

- 414 modelos, 421 MB en disco (sin contar animaciones sueltas ni efectos).
- **La web hoy carga ~8,2 MB**: `dist/` 1,9 MB (medido en `docs/BASE.md`) + `src/character/vin.glb` 5,7 MB +
  `src/character/clips.json` 0,6 MB. Quedan **~21,8 MB** de los 30 MB de primera carga.
- El peso de los personajes es casi todo animación: el mismo cuerpo pesa ~1 MB sin clips (versiones de
  `meshy/rigify`) y ~5 MB con los 49 clips de Mixamo pegados (`skaa/`). En la web los clips van aparte, en
  `clips.json`, y se comparten: **cada personaje extra cuesta ~1 MB** y se carga bajo demanda.
- Lo más pesado y menos útil: `quaternius/megakit` (44 MB, texturas de 2K y 4K), `models/polyhaven` (75 MB, 730.000
  triángulos para 32 props) y `radchenko` (36 MB de texturas para 1.392 triángulos).
- El kit propio de Luthadel (casas, muralla, plazas, campo) pesa 12 MB en total con texturas de 512: es la base
  natural para G3.

## Licencias y procedencia

| Origen | Familias | Licencia | Estado |
|---|---|---|---|
| Propio (scripts de `tools/blender/` en `godot`) | `luthadel/`, `weapons/`, `models/mistcloak`, `characters/allomancer` | nuestra | ok; la fuente es el script |
| Meshy (generado por Gabi) | `meshy/`, `skaa/`, `koloss/campamento` | plan pago: los modelos son nuestros | ok (confirmado por Gabi, 2026-12-07) |
| Poly Haven | `models/polyhaven`, `textures/polyhaven` | CC0 | ok (`LICENSE.txt` en cada carpeta) |
| Quaternius | `quaternius/*`, `animals/` | CC0 | ok (`License.txt`) |
| KayKit (Kay Lousberg) | `kaykit/` | CC0 según su sitio | sin `LICENSE` en la carpeta: agregarlo si se usa |
| Wovkulaka Games (Radchenko) | `radchenko/` | CC0 | ok (`License.txt`) |
| Mixamo (Adobe) | `mixamo/` | libre para usar en el juego, no para redistribuir sueltos | ver F1 |
| ActionForge | `actionforge/` | sin auditar | ver F1 |
| Desconocido | `koloss/Koloss.glb` (commit "test habilidades") | **sin procedencia** | no usar hasta saber de dónde salió |

**Meshy:** todo se generó con plan pago, así que los modelos son nuestros (con el plan gratis quedarían bajo CC BY 4.0).
Lo que se genere de ahora en más, también con plan pago. Los nombres y personajes de Mistborn son otro tema (ver
PLANIFICACION 29.4): no frena el uso interno.

## Por familia

| Familia | Modelos | En disco | Triángulos | Texturas | En uso en Godot | Decisión | Por qué |
|---|---|---|---|---|---|---|---|
| `meshy/` héroes (Vin, Kelsier, Ham, Breeze, Clubs, Dockson, Elend, Spook, Tindwyl, Straff, Cett, Jastes, Lord Legislador, Obligador, Terrisano, Mataneblino, Soldado, koloss joven y adulto, GordoNoble, NinaSkaa, NinoSkaa, MistbornHood, VinCorregida) | 24 | 64,0 MB | ~15.000 c/u | 1K | todos | **se adapta** | Mismo esqueleto que Vin: se empaquetan solo con la malla (~1 MB) y usan `clips.json`. Vin.glb (24,8 MB, 190 clips) queda como fuente de `tools/pack-hero.mjs`. |
| `meshy/Mistborn_Meshy.glb` | 1 | 7,9 MB | 20.000 | 2K | no | **se descarta** | Primera prueba del encapuchado, reemplazada por `MistbornHood`. |
| `meshy/Espectro.glb` | 1 | 1,7 MB | 10.377 | 3 × 2K | sí | **se posterga** | Enemigo de la bruma (H2+); bajar texturas a 1K al pasarlo. |
| `meshy/gente/` | 15 | 15,8 MB | 9.000–15.800 | 1K | sí | **se posterga** | Gente de ciudad: ~1 MB c/u, entra cuando haya multitudes. |
| `meshy/rigify/` | 13 | 12,9 MB | 7.600–30.000 | 1K | sí | **se posterga** | Las mismas personas que `skaa/` sin clips: son las que se pasan. SkaaH1b (30.000) se decima. |
| `skaa/` | 16 | 78,4 MB | 7.600–30.000 | 1K | sí | **se descarta** | 13 son copias de `meshy/rigify` con 49 clips de Mixamo pegados (~5 MB c/u). `Skaa`, `SkaaObrero` y `SkaaPilgrim` son únicos: pasan a "se posterga". |
| `meshy/casas/CasaSkaa6` | 1 | 0,8 MB | 3.434 | 2K | sí | **se posterga** | Casa suelta; si sirve, entra al kit de G3. |
| `koloss/campamento` | 13 | 4,2 MB | 1.200–4.900 | 2K webp | 10 de 13 | **se posterga** | Campamento koloss (H2+); bajar texturas a 1K. Las tres espadas no se usan. |
| `koloss/Koloss.glb` | 1 | 12,4 MB | 20.000 | 2 × 2K | sí | **se descarta** | Sin procedencia (decisión de Gabi: no se pasa; si hace falta otro koloss, se genera de nuevo en Meshy). Ya lo cubren `KolossJoven`/`KolossAdulto`. |
| `koloss/KolossMoves.glb` | 1 | 1,6 MB | — | — | sí | ver F1 | Son clips. |
| `kaykit/characters` | 5 | 18,1 MB | 5.700–7.000 | 1K | sí | **se descarta** | Estilo caricaturesco (PLANIFICACION 19). |
| `quaternius/characters` | 6 | 8,8 MB | 2.300–6.700 | 1K | sí | **se descarta** | Mismo motivo. |
| `characters/allomancer` | 1 | (.fbx + .blend) | — | — | sí | **se descarta** | Personaje de prueba, descartado. |
| `models/mistcloak` | 1 | 0,3 MB | 6.492 | — | sí | **se usa** | Capa de bruma de Vin (propia, `make_mistcloak.py`): punto de partida de G5. |
| `weapons/` | 12 | 3,1 MB | 550–2.300 | — | 10 de 12 | **se usa** | Propias y livianas: moneda (800), frasco, dagas, espadas, escudo. Salvo `dagger_crystal` (81.150 triángulos, 2,7 MB): se adapta (decimar). |
| `luthadel/` casas (48), muralla (10), campo (14), plazas y puestos (14) | 86 | 12,4 MB | 63.000 en total | 512 png | casi todo (por patrón) | **se adapta** | Kit propio con textura de 512: base de G3. La web hoy hace las casas por código (`src/world/house.js`); hay que decidir en G3 si el kit las reemplaza o las viste. |
| `models/polyhaven` | 32 | 75,2 MB | 630–103.000 | 3 × 1K c/u | 31 de 32 | **se posterga** | Muebles e interiores (H2+). Varios son muy pesados: cofre 103.000, tronco 83.000, ajedrez 77.000, piedra 66.000, candelabros 42.000. Decimar antes de pasar. |
| `radchenko/furniture.glb` | 1 | 36,0 MB | 1.392 | 12 × 2K | sí | **se adapta** | Muebles medievales CC0 livianos en geometría; las texturas bajan a 512–1K (de 36 MB a entre ~2 y ~9 MB, estimado por resolución). |
| `quaternius/megakit` | 94 | 43,9 MB | 121.600 en total | 2K y 4K | 64 de 94 | **se posterga** | Props de fantasía PBR; texturas a 1K antes de pasar. |
| `quaternius/buildings` | 10 | 4,4 MB | 66.500 | — | sí | **se descarta** | Low-poly; los reemplaza el kit propio (G23 de Godot ya lo pedía). |
| `quaternius/castle` | 30 | 0,5 MB | 9.700 | — | 9 de 30 | **se descarta** | Low-poly y casi sin uso. |
| `quaternius/props` | 34 | 1,0 MB | 22.500 | — | 20 de 34 | **se posterga** | Relleno barato de calles si hace falta. |
| `animals/` | 5 | 1,5 MB | 3.300 | — | sí (por patrón) | **se posterga** | Granjas y carretas (H2+). |
| `kaykit/items` | 3 | 0,1 MB | 780 | — | 1 de 3 | **se descarta** | Los cubre `weapons/`. |
| `textures/polyhaven` (roca, ladrillo de castillo, baldosas) | 3 juegos | 5,9 MB | — | 1K | sí | **se usa** | CC0, ya en 1K: suelo, muros y roca de la ciudad. |
| `luthadel/tex` (adoquín, ladrillo, lona…) | — | 4,9 MB | — | 512 | sí | **se usa** | Texturas propias del kit. |

## Primera carga propuesta

| Qué | Peso hoy | Nota |
|---|---|---|
| Código (`dist/`) | 1,9 MB | `docs/BASE.md` |
| Vin (malla + clips) | 6,3 MB | `vin.glb` + `clips.json` |
| Texturas de ciudad (`textures/polyhaven` + `luthadel/tex`) | 10,8 MB | pasándolas a WebP bajan; no medido |
| **Total** | **~19 MB** | queda ~11 MB de margen |

Todo lo demás (otros personajes, gente, koloss, interiores, props) se carga bajo demanda, a ~1 MB por personaje.

## Pendiente

- Agregar la licencia de KayKit si algún día se usa (hoy queda descartado).
- Medir con compresión (meshopt/Draco + WebP o KTX2) cuando haya compresor aprobado en el repo.
