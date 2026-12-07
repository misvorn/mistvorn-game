# MISTVORN | Pulido integral de movimiento y animación

**Versión 2.0 · Especificación de trabajo para Claude Code y Fabri**  
**Alcance:** ampliación de F21–F24 de `PULIDO_MECANICAS.md`.  
**Objetivo:** locomoción, parkour, vuelo alomántico y recuperación con continuidad, precisión de contactos y riqueza corporal comparable, como aspiración visual, a los juegos Assassin's Creed. No reproducir assets, código ni animaciones propietarias de esos juegos.

## 0. Mandato para el agente

Actuá como Lead Gameplay Animator, Technical Animator, especialista en traversal y QA de animación. No actúes como un agente que solamente conecta clips a estados. Tu responsabilidad es mejorar la experiencia completa de movimiento: intención → detección del contexto → elección de acción → trayectoria física → pose y contactos → transición → recuperación → siguiente acción.

- Leé este documento completo, `PULIDO_MECANICAS.md`, `PLANIFICACION_DESARROLLO.md`, `SISTEMA_DE_TRABAJO.md`, `CLAUDE.md`, las tareas F21–F24 y las instrucciones/contratos aplicables antes de editar. Localizalos en la estructura real; no inventes archivos o comandos si no existen.
- Trabajá sobre la rama de integración vigente y una tarea por vez según el Sistema de Trabajo. Respetá la aprobación de Fabri antes de terminar/push/merge, los chequeos y la coordinación con Lucho y Gabi. No abrir PR ni modificar el flujo acordado.
- No agregar mecánicas jugables nuevas. Las variantes de animación y detección contextual son pulido si conservan las capacidades, reglas, controles y alcance aprobados. Una escalada de geometría nueva, una maniobra adicional, una asistencia que modifica alcance/velocidad, una acción de equipo o un poder nuevo se registra como propuesta, no se implementa sin autorización. Atium, feruquimia y segunda etapa de alomancia siguen pausados.
- Priorizá respuesta al input, libertad y habilidad del jugador, conservación del impulso, contactos físicos creíbles, variedad y naturalidad. Nada de animaciones bonitas que bloqueen el control sin razón. Respetá compromisos y ventanas de cancelación ya aprobados; no otorgues ventajas mediante cancelaciones de animación.
- No sustituir el controlador, el rig, las físicas ni la arquitectura por un framework externo. Reuse First: conservar → corregir → parametrizar → retargetear → adaptar → crear. No migrar de Three.js a Unity/Godot/Unreal.
- No dar por hecho que una mecánica funciona porque el clip reproduce o el test automatizado pasa. Inspeccionar el modelo real en ejecución, en movimiento normal, cámara lenta y cuadros de contacto. Usar el monigote para diagnóstico, no como única evidencia visual.
- No declarar una prueba manual realizada por Fabri si no sucedió. No inventar clips, mediciones, licencias, resultados o cambios del repo.

### 0.1 Criterio de alcance

**A** = pulido de acción existente: permitido dentro de la tarea. **C** = variante contextual: comprobar si ya está soportada por el controlador; si necesita nuevas reglas, requiere acuerdo previo. **P** = propuesta futura: registrar, no implementar. En las tablas, una variante no es automáticamente una habilidad autorizada. La auditoría debe asignar A/C/P a cada subcaso, marcar N/A con motivo cuando corresponda y conservar la lista completa. No crear una animación por cada combinación si capas/IK permiten resolverla con calidad equivalente.

## 1. Auditoría inicial y catálogo

### 1.1 Material de partida declarado por Fabri

| Origen | Clips declarados | Situación indicada | Uso |
|---|---:|---|---|
| Vin (Meshy, Godot `assets/meshy/Vin.glb`) | 190 | La mayoría del empaquetado proviene de aquí | Comprobar plan, procedencia y permiso de uso |
| Mixamo (`assets/mixamo/`) | 72 | Ninguno en web según lista original | Uso dentro del juego; no redistribuir archivos sueltos sin permiso |
| Quaternius UAL 1 y 2 | 89 | Algunos `ual_*` | CC0 según fuente original; verificar edición adquirida |
| ActionForge (`assets/actionforge/`) | 23 | Ninguno en web según lista original | Revisar `AUDITORIA_ARTE.md` y condiciones aplicables |

374 entradas declaradas antes de descontar duplicados. El original informa 50 clips en `src/character/vin.glb`. No significa que los otros 324 sean todos únicos, compatibles, necesarios o licenciados. Estos números son un punto de partida, no un inventario comprobado del HEAD. `BIBLIOTECA_ANIMACIONES.md` histórico registra asimismo `VinCorregida.glb`, `MistbornHood.glb`, `AFClips.glb`, cortes y poses reutilizadas. Consultar el worktree de `develop` de solo lectura y no editar manualmente inventarios generados.

### 1.2 Entregable antes de implementar

1. Localizar controlador, rig, clips, mixer, capas, IK, ragdoll, cámara, físicas, detección de bordes, anclajes, eventos de alomancia y herramientas de pruebas. Identificar dueños y contratos afectados.
2. Registrar commit de partida, estado de ramas, capacidades realmente existentes, defectos reproducibles y rendimiento de referencia. Preservar cambios ajenos.
3. Enumerar TODOS los clips desde los recursos reales (no por nombres en documentos). Para GLB leer animaciones, canales, nodos, tiempos; para FBX usar herramientas existentes/Blender. Reconciliar diferencias de inventario; detectar duplicados, espejos y variantes de root motion.
4. Reproducir cada candidato sobre Vin en pose y escala correctas; comparar con monigote y trayectoria física. Identificar contactos, velocidad natural, dirección, fases y defectos. El nombre del clip no prueba su función.
5. Generar catálogo consultable, matriz de cobertura por situación y lista de huecos. Clasificar candidatos como reutilizable directo, recorte, espejo, retarget, corrección, combinación por capas, nuevo clip o N/A. Primero reutilizar, después fuentes externas.
6. Proponer orden de subtareas por dependencias y una prueba de referencia por familia. No implementar todo F21–F24 en un solo diff.

### 1.3 Metadatos por recurso y acción

Aprovechar registro existente si lo hay; no duplicar fuentes de verdad. Estos campos son semánticos, no obligan a crear un schema nuevo:

```yaml
# Ejemplo ilustrativo; nombres y tiempos NO son valores actuales del juego.
action_id: traversal.vault.low.forward
scope: C
source: ruta/archivo#clip
license: verificar
rig_family: humanoide_referencia
variant: mano_derecha
entry: [walk, run, sprint]
exit: [run, land, idle]
context: {height: rango_validado, depth: rango_validado, approach_angle: rango_validado}
clip_segment: {start: medido, end: medido}
root_policy: physics_or_constrained_root
nominal_speed: medido
contacts: [{effector: hand_R, target: obstacle_local, from: medido, to: medido}]
events: [segun_contrato_existente]
interruptions: segun_contrato_existente
fallback: accion_existente_segura
status: candidate
validation: {rig: pendiente, contact: pendiente, game_feel: pendiente}
```

Registrar duración, tipo loop/one-shot/pose, ejes/unidades, postura inicial/final, soporte (pie/mano dominante), tags de velocidad/dirección, máscaras, ventana de entrada/salida, condiciones, objetivo físico y licencia por clip. Revisar animaciones propias `Vuelo_*`, `coin_flick`, `steel_push`, `iron_pull`, `fall_roll` y las alternativas históricas antes de descartarlas.

## 2. Estándares técnicos de calidad

### 2.1 Composición y selección de movimiento

| Técnica | Aplicación | Restricción |
|---|---|---|
| Blend space 1D/2D | Idle–walk–jog–run–sprint, avance/retroceso/strafe | La velocidad real debe gobernar la cadencia; diferenciar dirección deseada, real y de mirada |
| Sincronización de fase de paso | Mezclas y cambios de velocidad | Pie izquierdo/derecho en fase equivalente; no resetear loops por cada cambio de input |
| Start/stop/pivot | Arranque, frenado, giros de 45/90/135/180° y cambios bruscos | Usar apoyo correcto; no forzar esperas largas ni giro instantáneo sin peso |
| Foot locking e IK | Pendientes, escalones, aterrizajes, bordes | Contacto en coordenadas de mundo o soporte local si se mueve; límites anatómicos, ajuste de pelvis y liberación gradual |
| Hand IK / target matching | Vault, colgada, mantling, pared, balanceo | Palmas y pies en objetivos válidos; orientar según normal de superficie y alcance; no estirar huesos |
| Motion warping | Ajustar root motion de una maniobra a altura, distancia y salida | Warping acotado; collision sweep; rechazar candidato imposible, no teletransportar ni deformar para encajar |
| Orientation/stride warping | Ajuste fino de orientación y longitud de paso | Usar dentro del rango natural del clip; elegir otro si se excede |
| Capas y aditivas | Mirada, respiración, torso, apuntado, gesto de metal, reacciones | Máscaras/precedencias y pesos explícitos; no romper manos ancladas ni apoyo inferior |
| Transiciones por fase | Encadenar acciones según postura, pie dominante, energía y dirección | Crossfade no reemplaza contacto; evitar pose pop, freeze, interpolación de poses imposibles |
| Movimiento secundario | Capa, faldones, accesorios | Respuesta a viento/velocidad/choque; evitar penetraciones visibles y mantener perfiles de desarrollo |
| Ragdoll y pose matching | Impacto, pérdida de apoyo, recuperación | Continuidad cápsula/cuerpo, selección de get-up por orientación y espacio |

El controlador sigue siendo la autoridad de la trayectoria jugable. Root Motion selectivo entrega desplazamiento al mismo controlador, sujeto a colisión, restricciones y fuerzas externas; evitar doble desplazamiento visual + cápsula. Si un objetivo desaparece, abortar mediante salida segura, sin dejar al personaje congelado o flotando. En multijugador preservar autoridad de simulación/eventos; la representación no decide daño o reservas.

No exigir motion matching completo ahora. Probar primero selección contextual por metadatos, blend spaces, fase y contactos. Evaluar un experimento de motion matching solo si la cobertura y métricas justifican el esfuerzo. No meter ML por moda.

### 2.2 Secuencia de una maniobra contextual

```
Input/intención + velocidad real + entorno + estado actual
 -> candidatos válidos (altura, profundidad, ancho, normal, alcance, salida libre)
 -> ranking (intención, continuidad, contacto, postura, velocidad, coste de ajuste)
 -> acción elegida, objetivo relativo a soporte y contrato de desplazamiento
 -> entrada y anticipación -> contacto/impulso -> vuelo/paso -> salida y recuperación
 -> control devuelto o siguiente acción válida
```

No seleccionar solamente el obstáculo más cercano. Considerar dirección de entrada, destino, obstáculos detrás, cámara y margen de error. Usar histéresis para evitar oscilaciones entre candidatos similares. Registrar por qué se rechazó cada acción, evitar snap injustificado; el jugador debe conservar intención. Si el sistema existente no permite una etapa, coordinar su cambio en lugar de falsear la pose.

## 3. F21 — Locomoción terrestre: catálogo ampliado

Cada fila contiene subcasos que deben convertirse en checks separados. No se presume que todos los clips existan. L/R = izquierda/derecha. Variantes direccionales se validan respecto del cuerpo y de la cámara cuando corresponda.

| ID | Familia | Variantes y situaciones a cubrir | Exigencia principal |
|---|---|---|---|
| F21.01 | Reposo | Neutral, alerta, relajada, cansada, tras sprint, tras combate, mirar L/R, cambio de apoyo, respiración y variación sutil | No repetir poses exageradas ni cortar input por idle secundario |
| F21.02 | Arranque | Idle→marcha/trote/carrera/sprint; adelante/diagonal/lateral/atrás; pie L/R; arrancar mirando otra dirección | Peso anticipatorio y primer apoyo alineado con intención |
| F21.03 | Marcha | 8 direcciones donde soporte el control; marcha lenta/normal, cambio de apoyo, giro suave | Cadencia y longitud de paso coherentes con velocidad real |
| F21.04 | Trote/carrera | Recta, curvas, diagonales, cambio de dirección, strafe de combate, retroceso cuando corresponda | Nada de moonwalk ni carrera de costado sin postura adecuada |
| F21.05 | Sprint | Arranque, aceleración, máxima velocidad, curva amplia/cerrada, soltar, volver a carrera | Inclinación de tronco y trayectoria sin pérdida arbitraria de control |
| F21.06 | Frenado | Walk/run/sprint→idle; L/R según fase; frenada suave, fuerte, antes de borde, contra pared; parar en pendiente | Pie de apoyo y distancia de detención coinciden; sin deslizamiento residual |
| F21.07 | Pivots | 45°, 90°, 135°, 180° L/R; parado, marcha, carrera; inversión repentina; cambio de cámara | Girar pelvis y tronco coherentemente, no rotar sobre ambos pies clavados |
| F21.08 | Giro en sitio | Mirada independiente, seguimiento de cámara, reorientación del cuerpo al superar ángulo | No girar personaje si solo se inspecciona cámara sin intención de desplazarse |
| F21.09 | Transiciones de gait | Idle↔walk↔jog↔run↔sprint; saltar niveles por input; spam de Shift; cambio durante giro | Continuidad de fase, pesos normalizados, sin reinicios repetidos |
| F21.10 | Crouch | Entrar/salir desde reposo y movimiento; idle, mirar, marcha 8 direcciones; sprint→crouch si está soportado; retroceder | Altura física y representación coinciden; impedir levantarse bajo techo |
| F21.11 | Esquiva/dash terrestre | Adelante, atrás, L/R, diagonales si permitidas; entrada desde idle/run/sprint; salida parado/correr | Desplazamiento real consistente, tiempos e invulnerabilidad si existen no cambian |
| F21.12 | Rodada | Delantera, lateral, atrás si permitido; baja/alta velocidad; salida a marcha, sprint, salto o agachado | Manos/espalda/rodillas sin atravesar suelo; conservar trayectoria definida |
| F21.13 | Slide | Entrada, loop, salida; frenada, giro permitido, bajo viga, al borde, contra obstáculo; levantarse/crouch | Cápsula durante slide; salida segura si no hay espacio vertical |
| F21.14 | Pendientes | Subir/bajar, transversal L/R, cambio de pendiente, pendiente límite, terreno irregular | Adaptar pies, pelvis y tronco; pie apoyado no desliza cuesta abajo salvo regla física |
| F21.15 | Escalones | Subida/bajada, un escalón, varios, escalera estrecha/ancha, giro y detención, cambio de sentido | Fases de apoyo y altura de pies correctas; no subir por teleport |
| F21.16 | Bordes y equilibrio | Aproximación, detenerse, caminar paralelo, pie cerca del vacío, giro; superficie angosta cuando esté soportada | Detectar soporte real, no autoimpedir caídas si esa no es la regla |
| F21.17 | Obstáculos bajos | Sortear objetos, contacto hombro/pared, pasillo estrecho, entrada/salida de apertura | No girar cápsula/malla a través de paredes; no agregar squeeze automático sin aprobación |
| F21.18 | Soporte dinámico | Suelo en movimiento o escombro si existe soporte físico; pérdida repentina, cambio de inclinación | Foot lock local al soporte, heredar velocidad según contrato |
| F21.19 | Movimiento con capas | Caminar/correr/agacharse mientras mira, apunta, lanza moneda, activa metal o recibe reacción leve | Locomoción continúa; gesto de torso no mueve pies indebidamente |
| F21.20 | Vestimenta | Cada familia con/sin capa y equipamiento compatible; giro, sprint, crouch, roll, stop | Ninguna penetración persistente ni pérdida de rig/anchors |

**Candidatos históricos:** `Idle_11`, `Alert`, `Catching_Breath`, `Long_Breathe_and_Look_Around`, `Quick_Walk`, `walking_2_inplace`, `Running`, `Lean_Forward_Sprint`, `Sprint_and_Sudden_Stop`, `Run_to_Walk_Transition`, `Run_Turn_Left/Right`, `Walk_Turn_Left/Right`, `Cautious_Crouch_Walk_*`, `Stand_Dodge*`, `Roll_Dodge*`, `slide_light`, `slide_right`. Algunos constan en el catálogo histórico, no necesariamente en el GLB web. Probar todos los candidatos útiles y evitar duplicar recursos sin ventaja visible.

**Salida F21:** locomoción de referencia con transiciones completas, giros y apoyos estables, sin patinaje apreciable y con respuesta inmediata a órdenes válidas. No pasar a pulido masivo de parkour si el sistema terrestre cambia de pose abruptamente.

## 4. F22 — Parkour: catálogo ampliado

No incorporar todas las maniobras de Assassin's Creed. La lista sirve para hacer exhaustivo el pulido del traversal aprobado. Si el controlador no soporta una acción (p. ej. barra, escalera vertical, salto entre bordes o pared diagonal), tratarla como C/P hasta autorización; los nombres del catálogo no prueban existencia jugable.

| ID | Familia | Variantes y situaciones | Contactos y condiciones |
|---|---|---|---|
| F22.01 | Detección | Obstáculo frontal/diagonal, bajo/medio/alto, fino/ancho, continuo/irregular; approach lento/rápido | Altura, profundidad, normal, ancho, espacio de salida y superficie estable |
| F22.02 | Superar bajo | Step-over, hurdle, apoyo de una mano L/R si aplica, sin mano si alcanza; salida andando/corriendo | Pie que supera, clearance y apoyo final |
| F22.03 | Vault rápido | Speed vault, lateral L/R, frontal, con carrera; salida directa a carrera/salto válido | Mano de apoyo y continuidad de impulso; no frenar siempre a cero |
| F22.04 | Vault controlado | Obstáculo medio, apoyo de dos manos, paso de piernas lateral, variante lenta; misma y distinta altura de salida | Palmas, rodillas, pies y cápsula no penetran |
| F22.05 | Obstáculo ancho | Subirse y cruzar, apoyar pies sobre superficie, bajar al otro lado; elegir en función de profundidad | No usar un vault corto si el cuerpo cae dentro del obstáculo |
| F22.06 | Mantle | Subida baja/media/alta dentro del alcance aprobado; desde suelo, salto o hang; subida rápida/lenta | Objetivo superior válido, apoyo y espacio para completar |
| F22.07 | Aproximación a pared | Salto de pie/carrera, impulso de pie L/R, agarre alto/bajo, entrada diagonal | No atraer a pared distante ni saltar a superficie sin apoyo |
| F22.08 | Captura de borde | Desde salto, caída, impulso de acero y salto con dirección lateral; captura limpia, corregida dentro de rango | Ambas manos o apoyo válido; velocidad máxima y alcance según contrato |
| F22.09 | Hang idle | Dos manos, pies contra pared, suspendido sin apoyo, balanceo residual, mirar L/R/arriba/abajo, descansar | Manos no flotan, cadera y piernas responden a soporte/impulso |
| F22.10 | Shimmy | Desplazarse colgada L/R, iniciar, detener, invertir, cambiar separación de manos, borde corto | Transferencia de mano por fase; no deslizar manos clavadas |
| F22.11 | Esquinas | Cóncava/convexa, L/R, borde con cambio de normal, unión irregular; detener antes de esquina si no válida | Revalidar apoyo siguiente y volumen corporal |
| F22.12 | Fin de borde | Límite L/R, interrupción, vuelta atrás, soltarse, caída al no haber soporte | No flotar ni inventar extensión de borde |
| F22.13 | Salida de colgada | Pull-up, bajar de forma controlada, soltada, salto de alejamiento si existe; salida a crouch/carrera | Devolver control sin pop; validar espacio detrás y arriba |
| F22.14 | Wall run | Entrada L/R/diagonal, carrera breve, cambio de inclinación, fin por distancia/energía/ausencia de pared si aplica | Pies/manos y trayectoria tangencial al plano, no magnetismo visual |
| F22.15 | Wall slide | Llegada lateral/frontal, descenso con manos/pies, desaceleración, fin de pared | Contactos coherentes, transición a caída/aterrizaje/agarre válido |
| F22.16 | Wall jump / tic-tac | Impulso L/R, pared a suelo, pared a pared, dirección de salida variable si ya existe | Impulso físico y animación en mismo instante; sin rebotes ilimitados nuevos |
| F22.17 | Gap | Salto entre tejados, llegada a misma altura/más alta/más baja, fallo de alcance, capturar borde o caer | Predicción sin asistencia excesiva; no ajustar distancia por clip |
| F22.18 | Bajada | Step-down, salto controlado, drop desde borde, descenso mirando hacia pared, entrar en hang al caer | Transición de apoyo a vuelo; no atravesar cornisa |
| F22.19 | Descenso acrobático | Leap of Faith, dive, rodada al caer si ya existe; llegada adelante/diagonal/atrás | No otorgar inmunidad/alcance nuevo por una animación espectacular |
| F22.20 | Geometrías estrechas | Tejado inclinado, parapeto, viga o borde cuando transitable; marcha, giro, pérdida de equilibrio | Pie sobre superficie y cápsula ajustada según reglas existentes |
| F22.21 | Encadenamiento | Run→vault→land→run; vault→hang→mantle; hang→drop→roll; wall slide→jump→land; gap→agarre→subida | Seleccionar entradas compatibles, preservar intención, no reiniciar a idle entre acciones |
| F22.22 | Obstáculo dinámico/destruido | Borde que se mueve o rompe antes/durante/después del contacto, caída de soporte, bloqueo de salida | Revalidación en tiempo real; salida segura y consistente con física |
| F22.23 | Interrupciones | Daño, cambio de dirección, reserva insuficiente, empuje/tirón, soltada, input perdido | Prioridad según contrato; contacto se libera conscientemente |
| F22.24 | Restricciones | Altura máxima/mínima, ancho justo, techos bajos, geometría diagonal, colisión detrás, puerta estrecha, lado bloqueado | Rechazo explícito de maniobra inválida; nunca atravesar estructura para terminar clip |

**Candidatos históricos:** `Parkour_Vault_1/2/3`, `vault`, `climb_wall`, `Jump_and_Grab_Wall`, `Grab_Wall_Midair_Idle`, `Hang_and_Climb_Left`, `Hang_and_Climb_Rght` (grafía histórica), `Hang_and_Push_with_Foot`, `Bar_Hang_Idle`, `diagonal_wall_run`, `Wall_Push_Jump_and_Flip`, `Wall_Support_Jump_to_Ground`, `Wall_Flip`, `Jump_Down_from_Wall`, `Leap_of_Faith`, `Dive_Down_and_Land*`. Confirmar disponibilidad, fase de contacto y naturaleza real de cada clip.

**Salida F22:** circuito de referencia encadenable y reproducible, con obstáculos de dimensiones distintas; sin teleport, agarres flotantes, cápsula atravesando geometría, bloqueos de control ni reinicio forzado a idle. Comparar mano/pie antes, durante y después de cada contacto. Probar rutas tanto perfectas como fallidas deliberadamente.

## 5. F23 — Aire, vuelo y alomancia: catálogo ampliado

La locomoción alomántica no es un vuelo libre genérico ni un jetpack. La representación debe expresar el vector real de fuerza, masa relativa, inercia, trayectoria, punto metálico y disponibilidad de reservas conforme a las reglas aprobadas. No cambiar balance ni capacidad del jugador para facilitar una pose.

| ID | Familia | Variantes y situaciones | Exigencia |
|---|---|---|---|
| F23.01 | Despegue | Salto quieta, marcha, carrera, sprint, agachada; pie L/R, dirección frontal/lateral/atrás si válida | Extensión y transferencia de peso, impulso físico sincronizado |
| F23.02 | Fases de salto | Ascenso, ápice, descenso; corto/largo/alto conforme a física, salto interrumpido por techo | Pose responde a velocidad vertical, sin clip de duración fija como autoridad |
| F23.03 | Caída | Borde sin salto, caída corta/media/larga, hacia delante/atrás, caída lateral, caída desde hang | Diferenciar salto de caída accidental; adaptación progresiva |
| F23.04 | Caída libre | Cuerpo extendido/recogido, giro, estabilización, mirada al destino, deriva por fuerza | Inclinación según vector real y control permitido; no pose genérica única |
| F23.05 | Pre-land | Detectar tiempo estimado de contacto, suelo plano/inclinado/estrecho, cambio de destino | Preparar piernas y tronco; cancelar si otro impulso evita aterrizar |
| F23.06 | Land suave | Desde salto corto, caída lenta, carrera, aterrizaje en pendiente, con velocidad lateral | Absorber impacto y devolver control rápidamente |
| F23.07 | Land medio/fuerte | A dos pies/un apoyo si válido, flexión profunda, tropiezo permitido, manos al piso | Reacción proporcional a velocidad/impulso; no por altura únicamente |
| F23.08 | Land con desplazamiento | Adelante/atrás/L/R, seguir corriendo, frenada, rodada, caer en crouch según contexto | Preservar componente horizontal, transición por apoyo real |
| F23.09 | Land fallido | Borde sin soporte, impacto lateral, suelo destruido, caída fuerte hacia ragdoll | No anticipar aterrizaje inexistente ni anclar a aire |
| F23.10 | Empuje acero terrestre | Quieto, correr, sprint, crouch, postura de combate; ancla delante/atrás/arriba/abajo/lateral | Brazos, hombros, torso y apoyo responden al vector y fuerza efectiva |
| F23.11 | Tirón hierro terrestre | Mismas direcciones, metal liviano/pesado, arrastre de cuerpo, frenado de fuerza | No confundir dirección gesto con sentido del desplazamiento físico |
| F23.12 | Empuje/tirón aéreo | En ascenso/ápice/descenso, fuerza lateral/vertical/diagonal, cambio de anclaje | Gesto y postura afectan solo capas necesarias; continuidad de velocidad |
| F23.13 | Empuje/tirón en parkour | Hang, mantle, wall slide, roll, slide, balanceo cuando sean compatibles; incompatible con manos ocupadas si regla exige | Resolver apoyo, gesto alternativo, cola o rechazo explícito; no crear uso nuevo |
| F23.14 | Salto de acero | Desde suelo/tejado, inicio rápido, impulso vertical/diagonal, salida de carrera; aterrizaje/agarre posterior | Pose acompaña aceleración real, sin cortar animación de salto arbitrariamente |
| F23.15 | Vuelo ascendente | Ascenso fuerte/suave, vertical/diagonal, postura extendida o recogida según velocidad | Alineación cuerpo-vector, ajuste de hombros y piernas |
| F23.16 | Vuelo horizontal | Adelante/atrás/lateral y diagonales según control, velocidad baja/media/alta | Postura por velocidad y dirección; conservar vista y puntería |
| F23.17 | Vuelo descendente | Descenso voluntario, caída tras perder fuerza, picado, frenado antes de suelo | No confundir caída pasiva con descenso controlado |
| F23.18 | Cambio de dirección | Giro L/R, curva, inversión, cambio vertical↔horizontal, corrección corta de trayectoria | Inclinación, rotación progresiva y contrapeso de extremidades |
| F23.19 | Aceleración/frenado | Nuevo impulso, contrafuerza, coast sin fuerza, frenar hacia ancla, recuperación | Expresar aceleración, no interpolar solo según velocidad máxima |
| F23.20 | Anclajes múltiples | Transferir ancla, alternar push/pull, metal que se mueve, masa distinta, dos fuerzas simultáneas si ya soportadas | Pose refleja resultante física; no inventar fuerzas adicionales |
| F23.21 | Balanceo | Aproximación, captura de ancla/barra según regla, arco ascendente/descendente, ápice, cambio de arco, liberación | Mantener contacto/longitud según contrato, cuerpo tangencial, piernas acompañan |
| F23.22 | Salida de balanceo | Soltar hacia arriba/frente/lado, salida corta/larga, siguiente anclaje, caída/aterrizaje | Conservar momento físico, no lanzar por duración del clip |
| F23.23 | Lanzar moneda | Quieto, marchar, correr, crouch, aire, hacia arriba/abajo/lado, vuelo y balanceo compatibles | Moneda nace del socket correcto en evento de liberación; trayectoria y gesto coinciden |
| F23.24 | Gesto moneda en capa superior | Alternar mano si permitido, mantener paso, apuntado, reacción al rechazo, ráfaga según habilidades existentes | No bloquear piernas; no duplicar proyectil; mantener hit timing |
| F23.25 | Quemar/avivar | Gesto discreto por cada metal activo; inicio, sustain, cambio y final; en locomoción y vuelo | `cast:start/hit/end` e `impact` según semántica vigente; VFX/audio coordinados con L/G |
| F23.26 | Peltre | Movimiento, caída, empuje y reacción bajo modificadores existentes | Adaptar cadencia y postura a capacidades reales; no imponer velocidad por clip |
| F23.27 | Fallo de alomancia | Metal fuera de alcance, no elegible, destruido, reserva agotada, objetivo ocluido según reglas | Transición visual limpia a caída/locomoción; feedback no simula éxito |
| F23.28 | Aire + entorno | Techo, fachada, esquina, agua, anclaje entre paredes, aterrizar sobre superficie móvil | Cápsula y malla dentro de límites; no perder estado o atravesar paredes |
| F23.29 | Secuencias mixtas | Correr→salto de acero→vuelo→moneda→tirón→hang→mantle→carrera; vuelo→frenar→land→roll | No resetear locomoción por gesto; revalidar toda transición |

**Candidatos históricos:** `Basic_Jump`, `Regular_Jump`, `Run_and_Jump`, `Jumping_Down`, `Fall1/2/3`, `freefall`, `fall_roll`, `Vuelo_A`, `Vuelo_B`, `Vuelo_Moneda` y otros `Vuelo_*`, `Grab_Bar_and_Swing_Forward`, `Fall_from_Bar`, `Rope_Hang_Backflip_to_Crouch`, `Push_Forward_and_Stop`, `Step_Forward_and_Push`, `push_heavy`, `pull_heavy`, `iron_pull`, `steel_push`, `coin_flick`, `Female_Throwing_Stance_Charge*`, `Female_Crouch_Pick_Throw_Forward`, `burn_focus`. Los gestos de alomancia requieren revisión de su función real; no sustituir por magia genérica si contradice la dirección o fuerza.

**Salida F23:** secuencias tierra–aire–parkour naturales, posturas diferenciadas por aceleración y dirección, liberación de moneda sincronizada, pérdidas de ancla/reserva gestionadas y fuerzas existentes intactas. Fabri evalúa expresividad y Lucho coherencia física; Gabi valida capa y efectos cuando corresponda.

## 6. F24 — Impactos, recuperación, ragdoll y agua

| ID | Familia | Variantes y situaciones | Exigencia |
|---|---|---|---|
| F24.01 | Hit leve | Frontal/espalda/L/R, cabeza/torso según contrato, durante caminar/correr/idle | Reacción aditiva o parcial; sin resetear locomoción si no hay interrupción funcional |
| F24.02 | Hit medio | Tropiezo, paso compensatorio, rotación, cambio de apoyo, recuperar movimiento | Dirección del impulso y desplazamiento coherentes |
| F24.03 | Hit fuerte | Knockback, knockdown delante/atrás/lado, impacto de fuerza o caída | Entrada por pose y velocidad, respetar daño y control establecidos |
| F24.04 | Choque en aire | Colisión frontal/lateral/espalda con pared, techo, suelo o elemento dinámico | Diferenciar reacción superficial y pérdida de control si corresponde |
| F24.05 | Pérdida de agarre | Golpe colgada, soporte destruido, tirón de otro cuerpo, caída | Liberar IK sin salto de pose, conservar impulso |
| F24.06 | Ragdoll entrada | Desde idle, locomoción, salto, vuelo, hang, roll y choque | Copiar pose y velocidades aplicables; evitar doble simulación de cuerpo/cápsula |
| F24.07 | Ragdoll activo | Caída en escalera, pendiente, escombros, pared, borde, agua según reglas | Límites articulares, estabilidad, no explosión física ni túneles |
| F24.08 | Ragdoll reposo | Boca arriba/abajo, costado L/R, en pendiente o junto a pared | Detectar soporte y orientación, no despertar por ruido numérico |
| F24.09 | Get-up | Supino, prono, lateral; transición a rodillas, ponerse de pie, crouch si falta techo | Pose matching y alineación al suelo; verificar espacio antes de elegir clip |
| F24.10 | Recuperación | Post-get-up→idle/walk/run según control, interrumpir por daño según contrato | Cápsula y pelvis coherentes; sin invulnerabilidad accidental |
| F24.11 | Entrada al agua | Caminar, correr, salto, caída, roll, vuelo, desde borde bajo/alto | Detectar profundidad real y distinguir agua transitable de natación |
| F24.12 | Superficie | Flotar/idle, inicio y parada de nado, brazadas, giro L/R, retroceso/lateral si soportados | Altura corporal según nivel del agua, fase y velocidad |
| F24.13 | Nadar | Adelante, curvas, cambio velocidad, transición a reposo y viceversa | Cadencia y desplazamiento coherentes; no caminar sumergido |
| F24.14 | Salida del agua | Playa/pendiente, escalón, borde, `swimming_to_edge` hacia hang/mantle si válido | Mano y pie apoyados, salida libre, no teleport desde agua |
| F24.15 | Agua + poderes | Entrada/salida con metal activo, empuje/tirón, moneda, peltre, impacto, pérdida de reserva | Solo acciones permitidas por diseño; cancelar/continuar de modo legible |
| F24.16 | Transiciones límite | Entrar/salir repetidamente, borde diagonal, agua cerca de suelo, caída sobre muro, impactos simultáneos | Histéresis, prioridad correcta, sin ping-pong de estados |

**Candidatos históricos:** `Hit_Reaction*`, `Slap_Reaction`, `Step_Back`, `Knock_Down*`, `hit_front/back/left/right`, `Stand_Up1-7`, `Arise`, `get_up`, `laytoidle`, `push_up_to_idle`, `Swim_Forward`, `Swim_Idle`, `swim_fwd`, `swim_idle`, `swimming_to_edge`. Verificar nombres reales, direcciones, soporte, retarget y clips de recuperación existentes. No agregar buceo, nado subacuático, muerte o rescate cooperativo si no están en alcance; registrar como P cuando corresponda.

**Salida F24:** impactos direccionales, recuperación sin discontinuidades, ragdoll funcional y entrada/salida de agua confiables en combinación con las mecánicas aprobadas.

## 7. Matriz de combinaciones y transiciones

No testear únicamente cada animación aislada. Generar matriz desde el conjunto real de acciones, agrupando equivalencias. Para cada cruce registrar `permitida`, `por capas`, `encolar`, `cancelar`, `bloqueada` o `N/A` según contrato actual y justificar. No todas las combinaciones deben ser posibles. Priorizar pares críticos y cadenas largas en lugar de un producto cartesiano imposible de mantener.

| Estado base | Acciones concurrentes o siguientes a comprobar |
|---|---|
| Idle/walk/run/sprint | Giro, crouch, frenado, salto, roll, slide, vault, moneda, push/pull, quemar/avivar, impacto |
| Crouch/slide/roll | Sprint, salto, salida con techo bajo, borde, agua, esquiva, moneda, push/pull, impacto |
| Vault/mantle | Salida a carrera, hang, salto permitido, choque, metal/poder, cambio de intención, soporte roto |
| Hang/shimmy | Esquina, mantle, soltada, caída, giro, impulso, moneda si compatible, impacto, ancla destruida |
| Wall run/slide | Wall jump, drop, hang, metal, impacto, fin de pared, movimiento de soporte |
| Jump/fall/freefall | Push/pull, moneda, anclaje, balanceo, contacto pared, aterrizaje, agua, impacto |
| Vuelo/balanceo | Cambio de anclaje y fuerza, frenar, reserva cero, gesto, choque, caída, hang, land |
| Land/recovery | Carrera, salto, roll, crouch, otro impacto, comando en buffer permitido |
| Ragdoll/get-up | Choques adicionales, pendiente, borde, espacio insuficiente, agua, volver al control |
| Swim | Reposo, nado, giro, salida, agua límite, metal y daño cuando permitido |

### 7.1 Secuencias obligatorias

- [ ] Sprint → vault bajo → carrera → salto de techo → aterrizaje con rodada → sprint, manteniendo Shift si es el control vigente.
- [ ] Marcha → frenada → salto durante ventana válida → caída → aterrizaje → inversión 180°.
- [ ] Rodar/deslizar/saltar justo al borde de techo, escalera y agua; repetir hacia cada lado permitido.
- [ ] Salto → captura de borde → shimmy → esquina → mantle → salida en movimiento, y variante con salida bloqueada.
- [ ] Pared → slide → impulso → caída/agarre, si las maniobras existen; intentar también fuera de rango.
- [ ] Carrera → salto de acero → cambio de anclaje → moneda → frenado → aterrizaje en pendiente.
- [ ] Balanceo → liberación → segundo anclaje → vuelo → caída; probar pérdida de anclaje antes y después de soltar.
- [ ] Push/pull y moneda durante todos los estados relevantes del original F21–F24; comprobar permitidos y rechazados.
- [ ] Poder con objeto liviano y pesado, metal fijo/móvil/destruido, reserva cero en medio de acción, peltre activo.
- [ ] Impacto durante salto, hang, vault, vuelo y aterrizaje; ragdoll → recuperación sobre suelo, pendiente y cerca de muro.
- [ ] Sprint/roll/caída → agua → nado → salida → carrera o hang permitido.
- [ ] Spam alternado de teclas, dos teclas opuestas, pérdida de foco y regreso, input sostenido, cambio brusco de cámara.
- [ ] Crouch bajo viga, intentar levantarse, slide con salida bloqueada, pasillo angosto, esquinas interiores/exteriores.
- [ ] Cada secuencia con capa puesta y sin ella; modelo real y modo funcional; repetir a 30, 60 y 144 FPS (si hardware lo permite; registrar FPS real).

### 7.2 Cobertura ambiental y entradas

Cruzar casos críticos con superficies planas, pendientes positivas/negativas/laterales, escalones, tejados, parapetos, callejones, techo bajo, obstáculos de varias alturas y profundidades, borde irregular, zonas con BVH y objetos físicos móviles/destructibles según soporte vigente. Probar alrededor de límites de detección (justo por debajo, igual y por encima), entrada oblicua, velocidad mínima/nominal/máxima real, ambos lados, cámara a pared y cámara libre. No hardcodear medidas del mundo sin contrastar unidades y contratos. Probar temporalmente las animaciones a velocidad reducida y mediante avance de cuadros: cámara lenta de inspección no equivale a simular FPS bajo.

## 8. Herramientas de inspección y QA

Reutilizar `anim-check`, `move-check`, `anim-measure.mjs`, `steel-check`, `coin-check`, `pieces-check`, `npm run check` y salas de Fabri si existen en HEAD y aplican. Consultar `package.json`. No crear otro framework de pruebas si se puede ampliar el existente. No desactivar checks por comodidad.

### 8.1 Laboratorio de movilidad

Ampliar salas existentes (`?sala=`) o proponer una sala permanente si hay uso recurrente, siguiendo Sistema de Trabajo. Configuración con obstáculos paramétricos (alturas, anchos, inclinaciones y separaciones), anclajes fijos/móviles según física, zona de caída/agua, circuito de secuencias encadenadas. Guardar casos reproducibles y parámetros.

Panel de inspección: clip y tiempo normalizado, pesos/capas, estado actual/anterior/siguiente, velocidad deseada y real, aceleración, fase L/R, root motion solicitado/aplicado, posición cápsula/pelvis, hitboxes, contactos e IK, candidato de parkour/razón de rechazo, objetivos y errores, fuerza/ancla/reservas, eventos, FPS/frame time, controles de pausa/step y cámara libre. Añadir solo lo que falte y que sirva a la tarea. Mantener los cuatro perfiles de desarrollo; ninguno debe alterar reglas de juego.

### 8.2 Qué medir (umbrales iniciales a calibrar)

Antes de fijar números, medir baseline, escala física, precisión de colisión, ruido y frame time. Proponer objetivos para el rig de referencia y registrar tolerancias acordadas con Fabri/Lucho. Los siguientes son criterios de prueba orientativos, NO requisitos físicos ya aprobados ni resultados medidos.

| Métrica | Medición | Objetivo inicial propuesto |
|---|---|---|
| Respuesta input→acción | Timestamp input válido a primer cambio funcional y primer cambio corporal | Sin espera artificial; medir p50/p95 y comparar baseline, fuera de compromisos legítimos |
| Foot skate | Desplazamiento de pie durante ventana de apoyo, relativo al soporte | Evaluar error máximo y acumulado; explorar tolerancia 1–3 cm por apoyo en superficie estable, ajustar a escala |
| Hand contact | Distancia y orientación palma/objetivo de apoyo durante fase fijada | Explorar 2–4 cm, sin agarre flotante visible; calibrar por mano/rig |
| Penetración | Profundidad y duración de intersección cuerpo/entorno con exclusiones legítimas | Sin penetraciones visibles persistentes; cero paso funcional a través de obstáculos sólidos |
| Pose discontinuity | Diferencia angular de huesos y desplazamiento de pelvis entre cuadros, respecto de velocidad esperada | Detectar saltos anómalos, no prohibir movimientos rápidos intencionales |
| Root vs cápsula | Diferencia solicitada/aplicada y offset de malla; reinicio/fin de acción | Sin doble movimiento, drift acumulado o corrección por teleport |
| Eventos | Tiempo de evento y pose de liberación/impacto; contar duplicados | Exactamente una emisión por evento esperado; objetivo visual de sincronía dentro de un cuadro de inspección, sujeto a tick/render |
| Transiciones | Tiempo y razón de entrada/salida; estado muerto, loops reiniciados | Sin estados trabados ni retorno obligatorio a idle entre acciones compatibles |
| Recuperación | Tiempo a control válido, pose inicial/final, apoyo y espacio | Sin snap ni get-up imposible; duración según contrato |
| FPS/timestep | Replay de misma secuencia y parámetros a 30/60/144 FPS reales o limitados | Resultado físico comparable dentro de tolerancias acordadas; no depender de cantidad de frames |
| Rendimiento | Frame times p50/p95, memoria, carga de clips, coste mixer/IK/warping | Comparar antes/después en perfiles simplificado y completo; no superar presupuesto acordado sin revisión |

No prometer cero clipping geométrico absoluto en toda vestimenta/pose posible. Separar defectos bloqueantes (colisión, pérdida de control, manos en vacío, eventos erróneos, crash), defectos de calidad (patinaje, pose pop, penetración visible), y detalles cosméticos. Un fallo conocido de clipping importante no se oculta con la capa o cámara.

### 8.3 Evidencia visual de cada variante

Grabar desde frontal, perfil, espalda y cámara habitual en casos representativos. Capturar inicio, contacto, ápice/impacto y salida cuando aplique; comparar antes/después. Inspeccionar foot lock/hand lock en modo corporal y versión completa con Vin. Usar video continuo a velocidad normal además de cuadros; no elegir solamente poses favorables. Si el agente carece de captura de video o visión del entorno, dejar el comando exacto y casos para Fabri; no falsificar aprobación.

Formato de resultado: `caso | versión | variante | entorno/entrada | esperado | obtenido | mediciones | evidencia | PASS/FAIL/PENDIENTE/N/A | revisión Fabri`. Registrar N/A y pendiente con explicación. Las etiquetas son para evidencia, no nuevos estados oficiales de tareas.

## 9. Bibliotecas y repositorios a evaluar

Referencias públicas verificadas por consulta web el 7/12/2026. Se distingue catálogo de assets, código reutilizable y referencia de diseño. No se descargaron ni ejecutaron paquetes en Mistvorn; no se validó el retarget ni la licencia de cada archivo. Antes de incorporar, revisar versión, licencia de datos, código y modelos por separado, permiso de adaptación, uso comercial, acceso del equipo y distribución en web. En navegador los recursos pueden quedar accesibles al cliente: verificar específicamente si se permite distribuir animaciones en el formato y empaquetado elegidos. No subir FBX comprados o clips Mixamo sueltos a repositorios públicos. No comprar sin aprobación.

### 9.1 Assets: orden recomendado

| Prioridad | Fuente | Cobertura y motivo | Condición |
|---|---|---|---|
| 0 | Material propio y worktree Godot | Los recursos declarados en §1 y clips `Vuelo_*`/moneda específicos del juego | Auditar antes de buscar sustitutos |
| 1 | [Quaternius UAL 1](https://quaternius.itch.io/universal-animation-library) + [UAL 2](https://quaternius.itch.io/universal-animation-library-2) | Locomoción, combate y parkour. UAL2 anuncia más de 130 animaciones, con ediciones y variantes root/no-root; revisar qué edición tienen | CC0 anunciado; no asumir que todos los clips de catálogo están en descarga gratuita |
| 1 | [Mixamo](https://www.mixamo.com/) · [FAQ Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) | Locomoción multidireccional, arranques, stops, jumps, escalada, reacciones, recuperación. Buscar variantes y verlas en rig | Gratis, uso en juegos personales/comerciales según FAQ; verificar límites de redistribución y web |
| 1 | [Rokoko Free Resources](https://www.rokoko.com/free-resources) · [Motion Library](https://support.rokoko.com/hc/en-us/articles/4410021302417-What-is-The-Motion-Library) | Mocap realista para locomoción, combate y gestos; consultar packs/clip concreto | Mezcla recursos gratuitos y ofertas de biblioteca; validar términos específicos |
| 2 | [RamsterZ — Ultimate Traversal Anims FBX only](https://www.ramsterzanimations.com/store-buy/p/ultimate-traversal-anims-fbx-only) | **Candidato de pago más específico**: catálogo declara 385 animaciones de escalada, bordes, marcha sobre vigas, vault/parkour, saltos, pared, balanceo, slide y transiciones. FBX sin controlador | Retarget del esqueleto UE/Unity a Vin; leer EULA y confirmar distribución web/equipo antes de comprar |
| 2 | [Threepeat — Parkour Animation Set](https://assetstore.unity.com/packages/3d/animations/parkour-animation-set-241266) | Más de 60 animaciones root motion declaradas, versiones in-place cuando corresponda, vaults y pared; alternativa más concentrada | FBX; revisar EULA de tienda, uso fuera de Unity y distribución web |
| 2 | [MoCap Online — Mobility](https://mocaponline.com/products/mobility) | Biblioteca de locomoción y transiciones con varias ediciones; catálogo anuncia 527+ animaciones en su oferta, verificar contenido de SKU | De pago, FBX/Blender y otros; comprobar licencia y muestra sobre Vin |
| 3 | [KinemIQ — Free Jump & Parkour](https://kinemiq.app/free-jump-animations/) | Visor de 22 movimientos con exportaciones FBX/GLB/BVH; útil para comparar rápidamente | La página atribuye esas animaciones a Quaternius CC0; no contarlas como nueva biblioteca única; verificar términos de herramienta y archivo |

No descargar cientos de archivos sin cobertura objetivo. Elegir muestras representativas: sprint-stop, pivot 180°, vault, mantle alto, hang-corner, wall-jump, landing roll, get-up. Retarget y probar contacto. Después comparar huecos realmente cubiertos y decidir compra/importación.

### 9.2 Repositorios y referencias técnicas

| Recurso | Qué estudiar | Uso y límites |
|---|---|---|
| [hh-hang/three-player-controller](https://github.com/hh-hang/three-player-controller) · [README EN](https://github.com/hh-hang/three-player-controller/blob/master/README_En.md) | Cápsula, BVH, foot IK, locomotion sets, cámara antioclusión, plataformas móviles y colisiones | Código MIT según repo; buen benchmark del stack, no reemplazar controlador Mistvorn |
| [AitorSimona/Traverser](https://github.com/AitorSimona/Traverser) | Toolkit Unity de traversal: locomoción, climbing, parkour, motion warping, root motion, animación procedural/física | Extraer conceptos y revisar licencia de código/assets por separado; no portar proyecto entero |
| [ThirdPerson Parkour System with TargetMatching](https://github.com/prototypesDeprakash/ThirdPerson_ParkourSystem_with_TargetMatching) | Escaneo de obstáculos, elección contextual y target matching manos/pies | Referencia C#/Unity; verificar licencia antes de reutilizar código o assets |
| [PabloMesquida/three-procedural-locomotion](https://github.com/PabloMesquida/three-procedural-locomotion) | Planificación de pasos, Two-Bone IK, pelvis y postura adaptativa | Comparar contra monigote/IK existentes. Auditar código, licencia y rendimiento; no importación automática |
| [orangeduck/Motion-Matching](https://github.com/orangeduck/Motion-Matching) | Selección de poses por trayectoria, coste, fase y transiciones | Código MIT según README; datos LAFAN1 separados y restringidos, no importar su base de animación sin permiso |
| [Ubisoft La Forge Animation Dataset](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | Referencia de investigación para locomoción, in-betweening y motion matching | CC BY-NC-ND 4.0 para dataset: no usar como biblioteca comercial/retarget distribuido; no confundir con animaciones Assassin's Creed |
| [CMU Motion Capture Database](https://mocap.cs.cmu.edu/) | Referencia de captura humana y diversidad de movimientos | Revisar condiciones originales de uso por fuente/formato; no asumir que derivados de terceros pueden redistribuirse |
| [Three.js SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils.html) · [Making a Game](https://threejs.org/manual/pages/game.html) | `retargetClip`, clonación de rig, mezcla de clips y mixer | Verificar API de la versión instalada. Herramientas, no solución de parkour completa |

No descargar código o datos con licencia dudosa. Si la fuente es un demo, un fork, una conversión de terceros o un dataset de investigación, no presumir permiso de incorporación. Anotar URL original, autor, versión/commit, licencia, evidencia y uso propuesto. No copiar animaciones extraídas de Assassin's Creed ni de juegos comerciales.

### 9.3 Cuando ninguna biblioteca cubra el caso

Usar Blender y recursos propios: keyframes, retarget, corrección de curvas, mirror validado, cortes y capas. Evaluar mocap propio o video-a-mocap como generación inicial solo tras comprobar términos y calidad; corregir contactos a mano. Para vuelo alomántico priorizar poses/gestos propios y ajustes procedurales ligados a fuerzas. Las herramientas no deben generar una animación genérica de vuelo si el movimiento real requiere un anclaje metálico. No producir cada caso a mano desde cero si hay una base compatible.

## 10. Flujo de importación y retargeting

1. Mantener origen editable y licenciado separado de artefacto runtime. Verificar escala/unidades, orientación, rest pose, root/hips, jerarquía, bind pose, ejes de huesos, mapeo L/R y twists.
2. Retargetear primero un loop de marcha, una acción de manos, un salto y un get-up al rig de Vin. Verificar animación local y global; corregir pelvis, longitud de miembros, pies y manos. Probar con/sin capa.
3. Recortar fases reales de inicio/loop/salida, normalizar nombres, marcar contacto y eventos, preparar root e in-place según necesidad. No borrar información de root antes de medir trayectoria; evitar doble aplicación.
4. Exportar a GLB/glTF/artefacto que usa el pipeline real (p. ej. `bake-clips.mjs` y `clips.json` cuando aplique). Validar nombres exactos, tracks, duración, compresión y contactos después de optimizar. No inflar `vin.glb` indiscriminadamente con todos los clips.
5. Seleccionar por contexto y reutilizar mediante máscaras y variantes. Espejar solo si la acción, el rig, el contacto y el equipamiento lo permiten; no invertir hit frames ni sockets por error.
6. Registrar peso y tiempo de carga. Decidir paquetes/agrupación solo si aporta valor medido; preservar licencias y consumidores. Mantener herramientas originales del equipo.

## 11. Orden de ejecución y entregables

| Pasada | Objetivo | Salida verificable |
|---|---|---|
| P0 | Auditoría y baseline | Catálogo real, lista A/C/P, cobertura y defectos con evidencia |
| P1 | F21 fundamentos | Rig/mezclas/phase/foot lock, locomoción y transiciones tierra en referencia |
| P2 | F22 contactos | Detección, vault/mantle/hang de referencia y hand IK/warping acotado; después variantes |
| P3 | F23 aire | Saltos/caídas/land básicos pueden anticiparse en P1; después vuelo y poderes según dependencias |
| P4 | F24 recuperación | Impactos, ragdoll, get-up y agua; anticipar correcciones críticas de seguridad/colisión |
| P5 | Cadenas | Integración tierra–parkour–aire–impacto–agua, matriz y rendimiento |
| P6 | Refinamiento | Variedad, detalles de torso/capa, calidad de transiciones, revisión final |

Orden orientativo, no cascada rígida. Fabri elige una tarea principal, otras avanzan según contratos; si hace falta un cambio de Lucho o Gabi crear/enlazar tarea por flujo vigente. Trabajar alternativas listas si la dependencia es fuerte. No cerrar F21–F24 como un único lote. Los IDs F21.01 etc. de este documento son identificadores de cobertura, no nuevos IDs oficiales de ramas/tareas. Los niveles M0–M4 y las sesiones de integración siguen vigentes.

### Definition of Done para cada subcaso

- [ ] Alcance y contrato existente comprobados; caso clasificado A/C/P/N/A.
- [ ] Candidato elegido mirando realmente el clip sobre Vin; se reutilizó antes de crear/importar.
- [ ] Entrada, mantenimiento/loop y salida; transiciones válidas y fallback definidos.
- [ ] Apoyos, pelvis, manos, pies, root/cápsula y colisiones inspeccionados; nada de pose pop o clipping persistente relevante.
- [ ] Input, velocidad real, momentum y eventos conservan comportamiento jugable aprobado.
- [ ] Direcciones, velocidades y geometrías aplicables probadas, incluidas fronteras y fallos deliberados.
- [ ] Combinaciones, interrupciones y encadenamientos relevantes probados.
- [ ] Verificado con/sin capa y perfiles de desarrollo; sin regresiones graves de FPS/timestep.
- [ ] Recursos y licencia registrados; fuente generada regenerada por herramienta si corresponde.
- [ ] Chequeos específicos y `npm run check` ejecutados según flujo real; resultados y evidencia guardados.
- [ ] Fabri lo revisó cuadro a cuadro y a velocidad normal; aprobó manualmente. Integración conjunta si corresponde.

## 12. Primera respuesta y comportamiento de Claude

Al recibir este documento, no respondas con otra lista genérica ni inicies una reescritura masiva. Primero entregá:

1. Inventario verificado de recursos y sistemas de movimiento reales, commit y rutas, con diferencias frente al documento original.
2. Matriz inicial F21–F24 por subcaso: existente, parcial, faltante, C/P o N/A; evidencia y recurso candidato. No deducir cobertura solo por nombre.
3. Los diez huecos más importantes por efecto jugable y dependencia, no por cantidad de clips. Priorizá fundamentos que desbloquean otras variantes.
4. Fuentes externas que cubren huecos concretos, muestra de clips que evaluar, permisos/licencias y coste de integración. Separar sugerencia de compra de decisión aprobada.
5. Plan ejecutable para el primer subcaso F21 con criterios observables, cambios previstos, dependencias y pruebas, preservando alcance y Sistema de Trabajo.

Después ejecutá la tarea que Fabri apruebe, con cambios pequeños y verificables. Cuando una prueba falle, corregí la causa y repetí los casos relacionados. No avances a otra familia por el solo hecho de que el happy path funciona. No marcar un movimiento hecho sin aprobación humana ni sustituir pruebas por un informe convincente.

**Resultado esperado:** una biblioteca de movimientos amplia y reutilizable, un personaje que transmite peso, intención y habilidad, manos y pies que interactúan con la geometría, y un parkour/vuelo alomántico que conserva fluidez incluso al encadenar acciones o cuando el jugador comete errores. La aspiración Assassin's Creed requiere iteración y validación visual, no una garantía de calidad por añadir cientos de clips.
