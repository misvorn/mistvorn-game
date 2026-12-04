# Migración a web

Rama `web-migration`, salida de `develop` el 3/12. Todo el juego web vive en `web/`. Godot queda intacto en la raíz y
sirve de referencia hasta que la web lo alcance.

El camino es el de **Small Magic** (patch.gg/games/blendi/small-magic, leído en su código):

- Three.js con WebGL para dibujar.
- **three-avbd** para la física de destrucción, en la GPU con WebGPU.
- Todo el escenario hecho por código, con un shader pintado.
- Calidad automática.
- Chequeos sin pantalla con Playwright.

Del código de Small Magic se toman ideas. Copiar solo se puede con lo que tiene licencia MIT (ver *Licencias*).

## 1. Qué aprendimos de Small Magic

| Tema | Qué hacen | Dónde |
|---|---|---|
| Pila | `three` 0.186, `vite`, `playwright-core`. JS, y TS solo en la física | `package.json` |
| Dibujo | `WebGLRenderer`, sin antialias del navegador: el suavizado es por muestreo propio según la calidad | `src/main.js` |
| Física | three-avbd corre en **otro dispositivo WebGPU**, solo cálculo, y no dibuja. Cada cuadro se leen las poses y WebGL las dibuja con el shader del mundo. Sin WebGPU, el mundo está pero no hay edificios rompibles | `src/ruin.js`, `src/physics/three-webgpu-shim.js` |
| Edificios | Pieza por pieza, cada pieza una caja: piedra en hiladas trabadas, entramado, cabios, tejas. Cada pieza se suelda a lo que toca. Las soldaduras se arman con la carga que soportan al asentarse, así que el derrumbe sigue el camino de la carga | `src/structures.js`, `src/physics/structure.ts`, `builder.ts`, `materials.ts` |
| Terreno | Una función de alturas. La malla cercana lee una **textura de alturas** en el vértice, así que cavar (`dugAt`) es escribir en la textura y no cuesta nada más. Los cortes son bloques que se mueven a mano, sin motor | `src/meadow/world.js` |
| Jugador | **Sin motor de física**: es cinemático contra la función de alturas, los troncos, las piedras y lo que sigue en pie | `src/player.js` (109 líneas) |
| Pintado | Sin texturas. Planos de color con líneas oscuras en las juntas, más claros del lado del sol. Las hojas son pinceladas que miran a la cámara | `src/paint.js` |
| Pasada final | Rayos de sol, un brillo leve, tono y viñeta | `src/page.js` |
| Calidad | Alta, media o baja: el tamaño de la imagen, el muestreo, las hojas, el pasto y las sombras (y cada cuántos cuadros se rehacen). En automático cronometra los primeros cuadros y baja de nivel mientras sean lentos. `?q=`, `?qv=` | `src/quality.js` |
| Volumen | 7 millones de triángulos por cuadro, pero instanciados y con pocos materiales | `src/quality.js` |
| Rebobinar | El tiempo se graba mientras corre el mundo y se puede volver atrás | `src/time.js` |
| Pruebas | `gaps.mjs` (cuadros de más de 30 ms), `screens.mjs`, `scene.mjs` (registra qué cayó y qué se rompió) | `tools/` |

### three-avbd

- **Qué es:** física de cuerpos rígidos en la GPU (*Augmented Vertex Block Descent*, SIGGRAPH 2025). Aguanta cientos
  de miles de cajas con contactos, fricción y uniones.
- **Licencia:** MIT, de Steven Bobyn (github.com/sbobyn/three-avbd). Small Magic usa la 0.4 RC, el commit `cd3ce90`,
  con un núcleo cambiado (el ordenamiento de adyacencia por montículo) y `poseInto`.
- **Qué ofrece:**
  - cajas, esferas y envolventes convexas;
  - uniones fijas y de rótula, que se rompen por fuerza o se doblan para siempre;
  - resortes;
  - impulsos (`applyImpulse`);
  - cuerpos fijos que se mueven, como puertas o plataformas;
  - rayos (`raycast`, y muchos a la vez);
  - eventos de contacto;
  - lectura parcial (`world.track(bodies)`, 160 bytes por cuerpo).
- **Requiere WebGPU.** Lo tienen Chrome, Edge, Safari 26 y Firefox donde ya lo trae. Sin WebGPU hay que tener plan B
  (sección 3).
- **Lectura asíncrona:** las poses llegan un cuadro tarde. Sirve para dibujar escombros, no para que el jugador se
  apoye en algo que se está moviendo.
- `src/physics/` de Small Magic ("Patch's destruction block") figura **MIT** en su `LICENCE-NOTES.md`. Antes de
  copiarlo hay que confirmar la cabecera de cada archivo (tarea W5).

## 2. ¿Sirve para Mistborn? Sí, con escala distinta

Small Magic tiene **4 edificios**. Luthadel tiene **miles**. Si cada casa estuviera en la física, serían más de un
millón de cuerpos y no entra.

**Regla: la ciudad duerme y se despierta donde la tocás.**

1. **Dormida:** cada barrio es una malla estática fusionada, en 1–3 llamadas de dibujo con el shader pintado. Los
   choques van contra un BVH (`three-mesh-bvh`, MIT) de las cajas de las piezas.
2. **Despierta:** cuando un empujón fuerte, una explosión o un koloss toca una casa, esa casa se construye en
   three-avbd pieza por pieza, se asienta unos cuadros (repartidos para no trabar ninguno) y se rompe. Se tapa el
   cambio con polvo, igual que en Small Magic.
3. **Tope:** unas 6–10 casas despiertas al mismo tiempo, según la calidad.
4. **Escombros quietos:** cuando paran, se hornean a estático. Su malla y sus cajas pasan al BVH y el cuerpo sale del
   motor.
5. **Sin WebGPU:** no hay destrucción. Una casa tocada solo tiembla con polvo, y el resto del juego anda igual.

**Personas y monedas: cinemáticas en la CPU**, como el jugador de Small Magic:

- Cápsula contra la función de alturas, el BVH estático y las cajas leídas de los cuerpos despiertos cercanos.
- Las monedas siguen una trayectoria con rayos contra el BVH.
- El acero y el hierro usan un **registro de metales** en la CPU: anclas fijas, monedas y piezas metálicas despiertas.
  Empujar una pieza despierta es un `applyImpulse`.

**El terreno:**

- Función de alturas portada de `terrain_gen.gd` y `city_plan.gd` (río, calles, plazas).
- Malla en anillos que lee la textura de alturas.
- Cráteres al escribir en `dug`.
- Los muros cortados se tratan como estructuras, no como terreno.

## 3. Decisiones (✅ = tomada)

- ✅ Rama `web-migration` desde `develop`. El intento `migracion-web` se borró.
- ✅ Escenario por código con shader pintado.
- ✅ **Personajes (4/12/2026):** por ahora monigotes con animación procedural propia (`web/src/character/stickman.js`),
  no los modelos ni los clips de Godot. Lo de Vin con Meshy (W11, W12) quedó en la historia (`583e434`). Las reglas de
  animación de `CLAUDE.md` (solo clips reales) son del juego en Godot; a los monigotes los mide `web/tools/anim-check.mjs`.
- ✅ Física de destrucción con three-avbd. Personas y monedas cinemáticas. Sin WebGPU, sin destrucción.
- ❓ **Estética:** Luthadel pasa a un estilo propio y pintado, sin los modelos de Quaternius, Radchenko ni KayKit.
  Hay que acordarlo con Gabi.
- ❓ **Godot:** ¿se congela, o lo nuevo de Gabi se porta después? Mientras no se decida, cada tarea porta el `.gd`
  como está en ese momento.
- ❓ **Dónde se publica:** Patch, itch o un hosting propio. Se decide en la W48.
- ✅ **Una sola ruta (4/12):** `localhost:5173/` es el juego, sin escenas aparte. Lo que hay para probar está en el
  mundo, en zonas a pie (`src/world/test-zones.js`: patio, reja contra el muro viejo, pórtico con carro y lingotes de
  hierro, barrio de casas, faroles, río). Escape abre el panel del mundo (`src/ui/world-panel.js`): hora, clima,
  niebla, bruma, calidad, metales, monedas, ir a una zona y reiniciar. Las banderas `?…` quedan solo para los chequeos.
- El multijugador va al final, con red propia.

## 4. Presupuesto (lo miden `gaps` y `perf` en cada tarea)

- Baja: 60 FPS en GPU integrada de notebook. Alta: 60 FPS en la PC de Lucho.
- Menos de 200 llamadas de dibujo y menos de 64 materiales distintos en la ciudad.
- La física despierta: menos de 4 ms por cuadro en la GPU (con el reloj de la placa, como `ruin.js`).
- Hasta 20 personajes animados de cerca. Entre 20 y 60 m se animan cada 2–4 cuadros. Más lejos, sin animación.
- Una sola sombra (el sol), que se rehace cada 1–3 cuadros según la calidad. Todas las demás luces son pintadas.
- Primera carga de menos de 30 MB. Los personajes se bajan cuando hacen falta.

## 5. Cómo se trabaja cada tarea

- **Una tarea por sesión, chica:** pedí "hacé la W7". Cada una lee solo los `.gd` que nombra y termina en un commit
  en `web-migration`, que también cambia su ⬜ por ✅ en la tabla de abajo.
- **Está terminada cuando:**
  - `npm run build` pasa;
  - `npm run check` (los chequeos sin pantalla) pasa;
  - la captura se ve bien;
  - el presupuesto se cumple.
- **Sin push ni merge** hasta que lo pidas.
- Las reglas de animación de `CLAUDE.md` valen también acá, con las herramientas web de la W15.
- Si una tarea crece, se parte en Wn-a y Wn-b en lugar de alargarla.

## 6. Tareas

Tamaño: **S** cabe holgada en una sesión. **M** usa buena parte de una sesión. Ninguna debería pasar de una.
✅ hecha, ⬜ pendiente.

### A. Base

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ✅ W1 | Crear `web/` con Vite y `three`: bucle con reloj único, banderas `?…`, `build.mjs` | `npm run dev` muestra cielo y piso; `npm run build` escribe `web/dist` | S |
| ✅ W2 | Calidad (alta, media, baja, auto) al estilo de `quality.js`, guardada; contador de FPS, llamadas de dibujo y ms | `?q=low` cambia; auto baja en una PC lenta | S |
| ✅ W3 | Chequeos con `playwright-core`: `screens`, `gaps`, `perf` (llamadas de dibujo y triángulos); `npm run check` | Los tres corren sin pantalla y escriben su informe | S |
| ✅ W4 | Copiar three-avbd (MIT, con avisos) en su propio dispositivo WebGPU, con el *shim* | 500 cajas caen y WebGL las dibuja instanciadas; sin WebGPU, un aviso | M |
| ✅ W5 | Estructuras: constructor, soldaduras armadas por carga y materiales (copiar el de Small Magic si la cabecera confirma MIT) | Un muro de prueba se derrumba de un impulso, siguiendo la carga | M |

### B. Mundo y aspecto

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ✅ W6 | Terreno: alturas de `terrain_gen.gd` y `city_ground.gd`, malla en anillos con textura de alturas, `dug` para cavar | Se recorre el suelo de Luthadel con cámara libre; un cráter de prueba | M |
| ✅ W7 | Material pintado único: color por vértice e id de material, sol y sombra, bruma, tinte de ceniza (reemplaza `terrain`, `cobblestone`, `planks` y `pbr_world`) | Hoja de capturas: piedra, madera, teja, empedrado y tierra | M |
| ✅ W8 | Cielo, sol, niebla, lluvia de ceniza y bruma (`sky.gdshader`, `weather.gd`, `dark_mist.gdshader`) | Día, noche y bruma en capturas; costo menor de 1 ms | M |
| ✅ W9 | Pasada final: tono, brillo barato y viñeta, según la calidad | Encendido contra apagado: diferencia de 1 ms o menos en baja | S |
| ✅ W10 | Agua del río (`water.gdshader`) | El río se ve en capturas; el presupuesto se cumple | S |

### C. El personaje

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ✅ W11 | `web/tools/assets.mjs` con `gltf-transform`: reducción a unos 15 mil triángulos, WebP, meshopt, clips aparte | Vin pesa menos de 5 MB; los originales no se tocan | M |
| ✅ W12 | Vin con su tabla de clips generada de `hero_clips.gd` y mezclas de 0,08–0,16 s al entrar y 0,3 s al salir | Quieto, caminar, correr y saltar se mezclan bien | M |
| ✅ W12b | Monigote con animación procedural: pasos que se clavan en el piso, IK de piernas y brazos, resortes (reemplaza W11 y W12) | `anim-check`: sin saltos de pose, el pie apoyado no patina, la cadera no se hunde | M |
| ✅ W13 | Controlador cinemático: cápsula contra terreno y BVH; caminar, correr, saltar, caer; cámara en tercera persona (de `player.gd`). Hecho con el monigote en un patio de prueba (`world/yard.js`); `tools/move-check.mjs` lo maneja contra pared, columnas, escalera, rampa y cajas | El monigote camina sin atravesar nada (adentro 0 cm) | M |
| ✅ W14a | Rodar, *dash* y agacharse. Con el monigote: ovillo que gira (voltereta), cadera baja (agachado) y cuerpo tirado adelante (dash); Q rueda (en el aire, dash), C o Alt agacha. Paso al costado, para después | Cada uno con su pose y su prueba (`anim-check`, `move-check`: viga a 1,25 m) | M |
| ✅ W14b | Agarrarse a bordes, nadar y deslizarse. Con el monigote: poses armadas (colgado, brazadas y patadas, deslizada). C corriendo se desliza; en el aire contra un borde a 1,6–2,6 m se cuelga (W trepa, S suelta); en el río nada | Cada uno con su pose y su prueba (`move-check`: plataforma de 2,2 m y el río) | M |
| ✅ W15 | Versión web de `feet_check` y `saltos` sobre el monigote: `anim-check` (la demo: pies, saltos de pose, cadera) y `move-check` (el jugador: saltos de pose en cada recorrido, con `tools/anim-measure.mjs`). `strike_check` queda para cuando haya golpes (combate) | Pies y saltos dan valores; los recorridos guiados, 0 saltos | M |

### D. Alomancia base

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ✅ W16 | Metales, reservas, quemar y avivar, F1–F9 (`allomancy.gd`, `metals.gd`); lista de metales en HTML. Son 8: F4 queda libre porque el atium está pausado (decisión de Fabrizio, 4/12). `src/allomancy/` y `src/ui/metal-list.js`; `tools/metal-check.mjs` (`npm run metals`). El contador pasa a Ctrl+F3 | Reservas que bajan; el HUD responde | M |
| ✅ W17 | Monedas: tirar (clic derecho o G; H suelta una), trayectoria con rayos al BVH y al terreno, registro de metales (`src/allomancy/coins.js`, `metal-registry.js`, `src/ui/coin-counter.js`; `tools/coin-check.mjs`, `npm run coins`). Solo acero; el registro rechaza el atium | Una moneda se clava y se recoge | S |
| ✅ W18 | Empujar y tirar de anclas, monedas y del propio jugador (`src/allomancy/steel-iron.js`; faroles en `src/world/metal-props.js`): 1800 N, alcance 40 m (según la masa), rampa de 0,12 s, FOV +4°/−2,5°, salto de acero (doble Espacio), líneas azules aditivas; `tools/steel-check.mjs`, `npm run steel` | Salto de acero y tirón a un farol | M |
| ✅ W19 | Empujar y tirar de piezas despiertas (`applyImpulse`): puertas, rejas, carros (`src/world/metal-pieces.js`, siempre en el mundo; el registro suma `kind: 'body'`): reja de 60 kg, puerta con bisagras (dos rótulas al mundo), carro de 150 kg y un muro viejo de ladrillo; `tools/pieces-check.mjs`, `npm run pieces`. El jugador todavía no choca con los cuerpos despiertos | Una reja empujada tumba un muro | S |
| ✅ W20 | Peltre, estaño (`tin_vision`), sentido del bronce y cobre base (`src/allomancy/senses.js`; monigotes de prueba de `src/world/dummies.js`; `tools/senses-check.mjs`, `npm run senses`). Sin árbol todavía: el estaño ya muestra a la gente | Cada uno con su efecto visible | M |

### E. Luthadel por código

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ✅ W21 | Kit de casa con parámetros: hiladas, entramado, techos y ventanas pintadas en el shader (`building.gdshader`). `src/world/house.js`: `randomHouse(semilla)` y `createHouse` dan una geometría con el material pintado; estilos piedra, entramado (con piso volado) y mixta; techo a dos aguas, de costado o a un agua; chimenea y puerta; ventanas (marco, vidrio, luz cálida, postigos) pintadas con `aWin`. un barrio de 6 en las zonas de prueba; `tools/house-check.mjs`, `npm run houses` | Hoja de 12 casas distintas | M |
| ✅ W22 | Plano de `city_plan.gd`: barrios y calles, casas fusionadas por barrio, LOD lejano. `src/world/city-plan.js` (muralla, 12 puertas, avenidas, calles, callejones, plazas, barrios; el suelo se empedra en calles y plazas con `pave`), `city-houses.js` (casas en hilera a los dos lados de cada calle, 5 variantes por barrio) y `city.js` (pedazos de 96 m, una llamada de dibujo cada uno; de lejos la casa `lite` de ~100–200 triángulos, de cerca la completa del kit, armada de a una por cuadro; nada más allá de 320 m). ~1900 casas, 65 pedazos. Sin colisión con las casas (W23). `tools/city-check.mjs`, `npm run city` | La ciudad entera con menos de 200 llamadas de dibujo | M |
| ✅ W23 | La Plaza Central de Godot (`main.gd`: `_build_plaza`): fuente de tres platos con la estatua de bronce y agua, 12 farolas, 10 puestos de lona, bancos, braseros, obeliscos, pozo, carretas, barriles, cajones y estandartes. `src/world/plaza.js` (formas simples con color por vértice; el jugador no las atraviesa); zona "Plaza central" en el panel de Escape | Captura de la plaza con la fuente al medio | S |
| ✅ W24 | Murallas, puertas, puentes y la plaza (`props.gd`, `poly_props.gd`). La plaza se hizo en la W23. `src/world/wall.js`: tramos de 12 m de varias alturas con almenas, torres redondas y cuadradas, 12 portones abiertos con dintel entre dos torres, 2 pasos del río con arco y rejas de hierro, y puentes de piedra donde las calles cruzan el río (el jugador los pisa y no atraviesa la muralla); zona "Puerta Sur (muralla)" en el panel de Escape. `tools/wall-check.mjs`, `npm run wall` | Capturas de la plaza y la muralla | M |
| ✅ W25a | Kredik Shaw por fuera (`kredik_plan.gd`, `kredik_citadel.gd`). `src/world/kredik.js`: la meseta a 8 m, el cordón de picos de roca (hasta ~50 m) con el desfiladero de la rampa de la Gran Entrada, la muralla exterior de 15 m con torres en las esquinas y puertas oeste y este, la Gran Entrada entre dos torres redondas, la muralla interior de 19 m con cuatro torres de 8 m de radio y 60 de alto, el torreón con dos agujas en la fachada y la gran aguja del Lord Legislador. Sin ventanas, arbotantes ni almacenes; ruido de picos propio. Zona "Kredik Shaw (rampa)" en Escape | Las agujas y la roca en capturas | M |
| ✅ W25b | Kredik Shaw por dentro (`kredik_interior.gd`, `kredik_level.gd`). Solo el Salón del Trono de dos alturas con pilares, la tarima y el trono, y una escalera a la galería del primer piso; faltan los 9 niveles del plano (subniveles, ministerio, cuarteles). `tools/kredik-check.mjs`, `npm run kredik` (recorrido a pie desde la rampa hasta la galería). Zona "Kredik Shaw (salón del trono)" | Se recorre el interior | M |
| ✅ W26 | Mercado: puestos, braseros, pozos de ceniza y carros (`brazier`, `ash_pit`) | Capturas; el presupuesto se cumple | S — `market.js` (fuente, 8 puestos, 3 carretas, brasero, farolas, mercadería, 6 casas), `pit.js` (empalizada con portón, 4 torres, 6 barracones, 8 fogatas, montones de ceniza, carretas, cajones) y `prop-kit.js`; el foso se hunde en `groundHeight` (`pitDepth`, último parámetro `pit`; `ground-check` compara sin foso y mide el fondo: 40 m). Perf: mercado 68 llamadas, foso 57 (tope 200). Atajos: formas simples en vez de los modelos, brasero sin llama ni luz, ruido propio para el foso (no el de Godot), sin obreros ni soldados, la empalizada sin colisión (con ella en el BVH la escalera de Kredik se traba: el paso `climb` del controlador depende del orden de los triángulos) |
| ✅ W27a | Taller de Clubs con sótano y trampilla (`workshop.gd`, `openable.gd`) | Se entra, se baja y se sale | M — `workshop.js` + `local-kit.js` (edificios en coordenadas locales); el terreno aprendió `hole()` (hueco sin dibujar con piso propio) y el agua se apaga en sótanos y en el foso (`dry`/`pitDepth` en `player.js`: en el foso se nadaba). `buildings-check`: entra, baja 2,75 m y sale. Atajos: sin armario ni trampilla que se abren (en la web no hay "usar"), rampa sin barandas (el controlador las toma por bordes y se cuelga), sin piso alto transitable ni muebles de los packs |
| ✅ W27b | Mansión Venture (`venture_manor.gd`) y aldea del sur | Se recorren | M — `manor.js` (zócalo con rampa, bloque con patio y claustro, tabiques con puertas, 4 torres con agujas, muro del terreno, verja y jardín) y `village.js` (muralla con 3 puertas, 90 casas en las calles, plaza con fuente, campanario y puestos, mansión del noble). Atajos: la mansión se recorre solo en planta baja (arriba macizo; sin sótano, pisos, torres por dentro ni muebles), las casas de la aldea no tienen colisión (como las de la ciudad), sin arrabales, granjas ni gente. Aparte: la escalera de Kredik (W25b) pasó a rampa de 29° por las puntas de los escalones, porque con escalones el controlador se trababa según el orden de los triángulos |

### F. Gente y combate

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ⬜ W28 | Pasar todos los personajes (Meshy, skaa, koloss) por `assets.mjs`, con una biblioteca de clips compartida | Informe con tamaños y triángulos de cada uno | S |
| ⬜ W29 | NPC base (`npc.gd`): estados, LOD de animación y de simulación por distancia | 100 NPC caminando dentro del presupuesto | M |
| ⬜ W30 | Civiles, cuadrillas skaa y vendedores (`citizen`, `skaa_*`) | Plaza y mercado poblados | M |
| ⬜ W31 | Combate cuerpo a cuerpo: combo, las 4 armas, el daño en el pico de la mano (`HeroClips.CUTS`, `strike_points`) | `strike_check` pasa | M |
| ⬜ W32 | Guardias (`guard.gd`) y NPC alománticos con su generador | Pelea contra un guardia y un Humeador | M |
| ⬜ W33a | Koloss y su campamento | Pelea contra un koloss | M |
| ⬜ W33b | Campeón, poderes del Lord Legislador y espectros de la bruma | Cada uno en la sala de pruebas | M |

### G. Progresión y poderes

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ⬜ W34 | Progresión y datos del árbol generados de `skill_tree.gd`; guardado en `localStorage` (`save_slots.gd`) | Ganar XP, guardar y recargar | S |
| ⬜ W35 | Ventana K del árbol y ranuras de habilidad en el HUD | Asignar y usar una habilidad | M |
| ⬜ W36 | Poderes de acero y hierro | Una prueba web por poder, como `power_rework_check` | M |
| ⬜ W37 | Poderes de peltre y estaño | Una prueba web por poder | M |
| ⬜ W38 | Poderes de cinc, latón, cobre y bronce | Una prueba web por poder | M |
| ⬜ W39 | Poderes del atium (rebobinar y sombras: idea de `time.js`) | Una prueba web por poder | M |

### H. Interfaz e historia

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ⬜ W40 | Pantalla de inicio, menú de pausa, elegir personaje y opciones | Navegable con teclado y joystick | M |
| ⬜ W41 | Mapa M, minimapa y brújula | Se ven el jugador y los objetivos | M |
| ⬜ W42 | Inventario, objetos, frascos y rueda de armas | Equipar y tomar un frasco | M |
| ⬜ W43 | Diálogos, misiones, diario y rastreador (`story/`) | La primera misión completa | M |
| ⬜ W44 | Salas de entrenamiento: combate, pista y sala de habilidades | Las tres cargan con `?room=` | S |

### I. Efectos y sonido

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ⬜ W45 | Partículas propias en lugar de Effekseer: chispas, polvo, estela de monedas, aura de peltre y avisos | Capturas; menos de 1 ms | M |
| ⬜ W46 | Sonido: Kenney y los sintetizados pasados a ogg, audio posicional y pasos | Se oye todo; `?nosound` lo apaga | M |

### J. Cierre

| # | Tarea | Listo cuando | Tam. |
|---|---|---|---|
| ⬜ W47 | Multijugador: elegir red (WebSocket con Node o WebRTC) y portar `network_manager.gd` | Dos pestañas en la arena | M |
| ⬜ W48 | Publicar: pantalla de carga, caché y destino elegido | Enlace jugable | S |

**Orden:** A, B, C y D en orden. Después E y F pueden alternarse, y G a I van en orden. La primera versión jugable
con destrucción queda en la **W23**.

### Pulido de movimiento (rama `fabri/web-fix`)

| Qué | Cómo se usa | Dónde |
|---|---|---|
| Voltereta en el aire sin envión | Q; justo antes de tocar el piso salva el aterrizaje | `character/controller.js` |
| Golpes: aterrizaje a lo grande, quedar herido, choque | Caer a más de 10,5 m/s, a más de 18 m/s, o perder 13 m/s contra una pared | `controller.js`, `stickman.js` |
| Balanceo | E sostenida quemando hierro; W toma impulso; sala de práctica Balanceo (la pista de x 0, z 108 a 168 queda solo para los chequeos) | `allomancy/steel-iron.js`, `world/metal-props.js` |
| Frenar la caída y curvar el vuelo | Espacio sostenido quemando acero; A y D en el aire | `steel-iron.js`, `controller.js` |
| Pesos | Solo te mueve el metal anclado o tan pesado como vos; lo liviano se mueve él | `allomancy/metals.js` |
| Piezas de la física sólidas | Muro, pórtico, carro, lingotes, reja y puerta | `controller.js` (`setSolids`) |
| Pies en el terreno (Foot IK) | Un rayo por talón y punta, la cadera compensa, dos huesos | `stickman.js` |
| Clips reales | `npm run bake-clips <carpeta assets/meshy de Godot>` | `tools/bake-clips.mjs` |
| Liana | La cuerda no se estira: lo que ibas hacia afuera sigue como péndulo; el cuerpo entero se orienta al ancla | `controller.js`, `stickman.js` |
| Vuelo horizontal | Rápido y plano, cierra brazos y piernas | `stickman.js` (`streamline`) |
| Caída grande | Manoteo, cae de cara, ragdoll Verlet (idea de GASP) y se levanta | `stickman.js`, `character/ragdoll.js` |
| Variantes de poderes y gestos | Tres tiros, empujes y tirones; gesto al encender cada metal; esprint con peltre | `player.js`, `bake-clips.mjs` |
| Frenadas | Cambiar de golpe de dirección o soltar el esprint: se afirma | `controller.js` |
| Bordes y paredes | Manos apoyadas de cerca; colgado A/D, S+Espacio salta atrás; pared muy alta: sube unos pasos y resbala | `controller.js`, `stickman.js` |
| Esperando | Quieto 7 s mira alrededor; tras un esprint largo recupera el aire | `stickman.js` (`waiting`) |
| Salas de práctica | Escape → Salas de práctica (o `?sala=hierro`, `acero`, `detectar`, `sigilo`, `parkour`, `lanzamiento`, `balanceo`, `vuelo`) | `world/rooms.js`, `tools/rooms-check.mjs` |

El streamline, el manoteo y el ragdoll son por código, no clips (excepción a la regla de animaciones de Godot).
Los guardias de la sala de sigilo son de práctica (cono de visión y olfato de metal), no la IA de PNJ (W29).

Cada cosa tiene su prueba en el panel (P) y se mide en `tools/feel-check.mjs`.

## 7. Licencias

- three.js y three-avbd: MIT. Sus avisos van con la build, como hace Small Magic.
- `src/physics` de Small Magic: MIT según su `LICENCE-NOTES.md`. Si se copia, va con su aviso.
- El resto del código de Small Magic es licencia Patch: no se copia, solo se toman ideas.
- Modelos de Meshy y clips de Mixamo: van dentro de la build, igual que hoy. Si se publica `web/`, no pueden ir los
  archivos sueltos.
- Dependencias nuevas, todas MIT: `three-mesh-bvh` (choques) y `@gltf-transform/*` (solo para el script de assets).
