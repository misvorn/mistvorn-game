# MISTVORN — Planificación integral del desarrollo

**Versión:** 1.0 · **Fecha:** 5 de diciembre de 2026  
**Equipo:** Luciano (Lucho), Fabrizio (Fabri) y Gabi  
**Naturaleza:** documento rector de producción de videojuego, complementario a `SISTEMA_DE_TRABAJO.md`.  
**Estado:** consolidación de las decisiones 01–24 aprobadas por el equipo y definición de los puntos 25–30 por delegación expresa. Roadmap de referencia, pendiente de contrastar con la implementación efectiva antes de materializar el backlog.

> Este documento establece qué construir, en qué orden, por qué, con qué dependencias y bajo qué condiciones se considera validado. El Sistema de Trabajo establece cómo ejecutar las tareas y operar Git. No reemplaza el diseño narrativo, el registro de habilidades, los contratos especializados ni la documentación técnica del repositorio. No constituye una auditoría jugable ni declara realizadas las tareas propuestas.

## Índice

- [A. Fundamentos de producción](#a-fundamentos-de-producción): 01 visión, 02 pilares, 03 alcance, 04 estrategia.
- [B. Organización del equipo](#b-organización-del-equipo): 05 responsabilidades, 06 autoridad, 07 disciplinas compartidas, 08 coordinación.
- [C. Pipeline de producción](#c-pipeline-de-producción): 09 capas, 10 madurez, 11 pasadas, 12 Quality Gates, 13 contratos, 14 cambios.
- [D. Producción de contenido](#d-producción-de-contenido): 15 físicas, 16 magia, 17 personajes, 18 animaciones, 19 arte, 20 niveles, 21 combate, 22 narrativa, 23 presentación.
- [E. Planificación y control](#e-planificación-y-control): 24 roadmap, 25 prioridades, 26 integración, 27 calidad, 28 multijugador.
- [F. Consolidación](#f-consolidación): 29 migración, 30 indicadores y mejora.
- [Anexos operativos](#anexos-operativos): reglas para Claude, plantillas, riesgos, fuentes y decisiones pendientes.

## Convenciones y precedencia

- **Aprobado:** decisiones 01–24 y sus observaciones expresas. Los ejemplos y valores ilustrativos que acompañaron la discusión no son parámetros aprobados.
- **Delegado:** decisiones operativas 25–30, formuladas aquí para aplicar los principios ya acordados. Claude puede afinarlas con evidencia; no puede cambiar el producto o los acuerdos estructurales unilateralmente.
- **Histórico:** dato procedente de Godot, del antiguo plan W o de documentos anteriores. Sirve para reutilizar y diagnosticar, no para certificar el estado presente.
- **Pendiente:** cuestión que exige inspección, medición o decisión específica. No se trata como funcionalidad terminada ni como autorización de ampliar el alcance.

La fuente de verdad operativa es el repositorio `misvorn/mistvorn-game`, rama de integración `develop`. La rama `godot` de Godot permanece congelada como referencia; no se mergea. El procedimiento de ramas, estados, pruebas, aprobaciones y merges se rige por `SISTEMA_DE_TRABAJO.md`. La visión y prioridades de producción se rigen por este plan. Los documentos de diseño especializados conservan autoridad sobre sus detalles compatibles con las decisiones recientes. Ante contradicción material, registrar el conflicto y aplicar la gobernanza acordada, no resolverlo silenciosamente.

El plan W queda descartado como roadmap; se conserva lo construido y su evidencia histórica. Las viejas tareas, numeraciones y skill `tarea` no son el backlog activo. Los hitos H0–H6 de este plan no cambian las fases operativas 0–2 del Sistema de Trabajo ni crean ramas por hito.

# A. Fundamentos de producción

## 01. Visión del producto

Mistvorn es un RPG de acción y exploración, centrado en combate estratégico **PvE cooperativo contra IA**, ambientado en una interpretación del universo de Mistborn. El mundo abierto y la verticalidad son el marco de la experiencia, y la alomancia, las físicas y el movimiento son sistemas interdependientes. El PvP queda como horizonte lejano, fuera del desarrollo y balance prioritarios.

La experiencia objetivo permite que cada jugador domine mecánicas, elija su especialización y contribuya al grupo de manera diferente. El desafío no se resuelve solamente acumulando nivel y estadísticas: conocer el mundo, interpretar amenazas, aprovechar oportunidades y ejecutar acciones con precisión debe producir una ventaja tangible. La progresión no se elimina, sino que amplía capacidades y opciones.

La referencia narrativa contempla 1–4 participantes y una historia compartida, incluyendo juego individual. El momento de consolidación de red se establece en 24 y 28; las reglas específicas de persistencia y sesión se validarán sobre la versión web.

## 02. Pilares y criterios de diseño

El centro es el combate y la estrategia PvE cooperativa. El movimiento une el combate y la alomancia: no es un medio de transporte separado del resto de la experiencia.

| Pilar | Implicación verificable |
|---|---|
| Combate expresivo y desafiante | Patrones, ventanas de respuesta, contramedidas y decisiones; un jugador experto puede vencer amenazas de nivel superior. |
| Alomancia sistémica | Fuerzas, recursos, sentidos y estados interactúan con objetos, enemigos y otros poderes. |
| Libertad y fluidez de movimiento | Encadenar locomoción, parkour, vuelo, evasión y combate con control y continuidad. |
| Cooperación significativa | Complementariedad voluntaria y estrategias emergentes, sin imponer composición de clases. |
| Mundo físicamente reactivo | El entorno proporciona rutas, anclajes, recursos, coberturas y oportunidades de destrucción. |
| Inmersión y coherencia | Fantasía oscura, materialidad, narrativa y lenguaje perceptual reconocible. |
| Progresión y especialización | Estadísticas y nuevas posibilidades tácticas sin anular el dominio mecánico. |

**Regla de conflicto:** proteger Game Feel y control, la expresión de habilidad y la profundidad estratégica antes de perseguir realismo literal, detalle ornamental o volumen de contenido. Las decisiones deben equilibrar estos criterios, no maximizar uno aisladamente. El juego será desafiante, no necesariamente punitivo como un Soulslike; la agresividad elevada de jefes no justifica ataques ilegibles, controles toscos ni castigos arbitrarios.

## 03. Alcance y control de crecimiento

Alcance progresivo controlado. La etapa activa prioriza pulir los ocho metales principales, consolidar combate, movilidad, entorno, personajes y cooperación, y demostrar una experiencia representativa antes de producir todo el mundo o la campaña. Se distingue el alcance de un hito del alcance total del juego.

| Clasificación | Tratamiento |
|---|---|
| Núcleo | Sistemas necesarios para demostrar los pilares: combate, alomancia principal, movimiento, IA, entorno reactivo y cooperación. |
| Esencial para el hito | Componentes imprescindibles para su criterio de salida, aunque no sean un pilar por sí mismos. |
| Expansión de contenido | Nuevos escenarios, enemigos, equipo y misiones sobre fundamentos consolidados. |
| Complementario | Mejoras valiosas que no bloquean el resultado actual. |
| Experimental | Propuestas reversibles, con pregunta de diseño y límite de alcance. |
| Pausado/futuro | Atium, feruquimia, segunda etapa de alomancia y PvP. No asignar producción de estos sistemas sin reactivación expresa. |

Las 48 habilidades de los ocho metales principales son inventario de referencia, no compromiso de completar todas durante esta etapa. Las seis de Atium se registrarán, pero permanecerán pausadas. Debe identificarse qué habilidades constituyen la segunda etapa pausada; no se encontró una delimitación inequívoca en los documentos consultados. Las combinaciones emergentes de sistemas activos son deseables; una habilidad combinada diseñada solo entra si aporta valor y está dentro del alcance aprobado. Las 36 combinaciones históricas no son un backlog automático.

Las mejoras aisladas, reversibles y de bajo esfuerzo dentro del alcance podrán decidirse individualmente. Cualquier implementación no planificada que implique mucho trabajo total del equipo se conversa previamente. Los cambios estructurales, estratégicos, de alcance o que comprometan trabajo transversal requieren aprobación conforme a 06 y 14. El tiempo de generación por IA no equivale al costo real de producción, integración y prueba.

## 04. Estrategia de desarrollo

Modelo híbrido incremental con paralelismo escalonado. Cada disciplina puede producir en paralelo cuando sus dependencias y contratos lo permitan; no se exige que una termine completamente para que otra comience. Tampoco se producen masivamente recursos definitivos sobre fundamentos experimentales.

Secuencia general: auditar y reutilizar → experimentar con alcance limitado → consolidar acuerdos críticos → producir referencias integradas → validar una experiencia representativa → ampliar familias y contenido → consolidar versión. Las fases se solapan. La investigación narrativa y artística, el diseño conceptual, las herramientas y los componentes independientes pueden avanzar antes de que los sistemas dependientes estén terminados.

Distinguir exploración (aprender, comparar, descartar) de producción definitiva (reutilización, estabilidad, integración y calidad). Cada integrante tendrá un frente principal y opciones alternativas disponibles. Si una dependencia fuerte bloquea una tarea, cambiar a otra tarea útil; la dependencia puede bloquear la tarea, nunca debe paralizar a la persona. No se abandona automáticamente una alternativa casi finalizada al desbloquearse la prioridad original.

# B. Organización del equipo

## 05. Especialización flexible y responsabilidades

| Área | Referente principal | Participación complementaria |
|---|---|---|
| Físicas, colisiones, alomancia, combate funcional | Lucho | Fabri y Gabi en contratos y percepción. |
| IA, progresión, multijugador | Lucho | Equipo en diseño y playtesting. |
| Rigging, articulaciones, locomoción, animaciones, IK, ragdoll y transiciones | Fabri | Lucho para física; Gabi para malla, skinning y equipo. |
| Modelos, assets, materiales, shaders, VFX, iluminación y renderizado | Gabi | Fabri en adaptación corporal; Lucho en propiedades funcionales. |
| Level Design funcional, layout y traversal | Fabri | Lucho para interacción; Gabi para arquitectura. |
| Environment Art y composición | Gabi | Fabri y Lucho para accesibilidad y gameplay. |
| Historia y diseño narrativo de misiones | Gabi | Los tres en decisiones y encuentros; Fabri en ritmo y recorridos. |
| Objetivos, estados y consecuencias de misión | Lucho | Gabi en intención narrativa; Fabri en secuencias. |
| UX, interacción y cámara | Fabri | Lucho en funcionamiento y cámara; Gabi en identidad gráfica. |
| UI funcional | Lucho | Fabri y Gabi. |
| UI visual | Gabi | Fabri y Lucho. |
| Sonido de acciones, movimiento y combate | Fabri | Lucho en eventos; Gabi en coherencia perceptual. |
| Música y ambiente sonoro | Gabi | Los tres en experiencia. |
| Gameplay, diseño de mecánicas, Game Feel, balance, dirección artística y dirección general | Los tres | Responsabilidad compartida, sin jerarquía rígida. |

Las asignaciones adicionales fueron definidas buscando afinidad, coordinación y carga equilibrada; son referencias, no propiedad exclusiva. Pueden redistribuirse según disponibilidad. Cada integrante prueba su trabajo y los tres participan en la validación transversal. Las ramas son unidades de trabajo, no límites de propiedad de una disciplina.

## 06. Gobernanza y autoridad

Gobernanza colaborativa híbrida, sin superioridad de un integrante sobre los demás. Priorizar consenso; admitir mayoría 2/3 para decisiones reversibles que no comprometan contratos ni impongan trabajo a otro sin coordinación. Exigir unanimidad para cambios estructurales, de alcance, dirección, alto esfuerzo no previsto o que comprometan significativamente trabajo de varias disciplinas. Si no se obtiene la aprobación necesaria, mantener el acuerdo vigente, registrar alternativas y continuar con otro frente.

| Clase de decisión | Actuación |
|---|---|
| Individual, aislada y reversible | Ejecutar con autonomía dentro del alcance y contratos. |
| Afecta un consumidor o disciplina | Coordinar previamente, registrar acuerdo y comprobar compatibilidad. |
| Gameplay o dirección compartida | Presentar propuesta y obtener revisión colectiva según impacto. |
| Estructural, alto esfuerzo o nuevo alcance | Comparar alternativas, estimar impacto total, aprobación unánime previa. |

Cuando sea viable, comparar prototipos y resultados de playtesting en lugar de decidir exclusivamente por opiniones. La ausencia de respuesta no equivale a aprobación. La aprobación de producto y la autorización de integrar una tarea son diferentes; ambas conservan las reglas del Sistema de Trabajo.

## 07. Diseño individual, revisión compartida y coordinación

Por los distintos horarios del equipo, se trabajará principalmente de forma individual y asincrónica. Un integrante puede explorar, diseñar y construir propuestas dentro del alcance acordado; los demás las revisarán cuando corresponda. Las sesiones en conjunto se reservan para decisiones importantes, discrepancias, integración y experiencias que requieran participación de los tres.

Asignar un coordinador por funcionalidad relevante. Su cometido es mantener coherencia, identificar dependencias, evitar duplicaciones, comunicar cambios, organizar contribuciones y presentar evidencias. No adquiere autoridad jerárquica. Puede variar entre Lucho (poder o enemigo), Fabri (locomoción o recorrido) y Gabi (familia visual o ambiental).

Cuando se justifique, acordar un brief breve: experiencia buscada, comportamiento, restricciones, consumidores, referencias y aceptación. Guardarlo en el registro de funcionalidad existente o su tarea, sin repetir documentación. Evaluar conjuntamente responsividad, control, predictibilidad, fluidez, peso, legibilidad, impacto, expresividad, equilibrio y coherencia artística. Gabi coordina la Art Bible con aprobación de los tres.

## 08. Coordinación asincrónica

Repositorio como fuente de verdad; Discord como canal de comunicación. Registrar en el repositorio las decisiones, acuerdos vigentes, dependencias, evidencias, resultados y tareas. Discord sirve para avisar, conversar y compartir pantalla, no para mantener la única copia de una decisión.

Usar D0–D3 (13) para distinguir independencia, placeholder, contrato y bloqueo fuerte. Priorizar placeholders estructuralmente compatibles; los descartables deben ser explícitos. Cada entrega a otro integrante indicará qué está integrado, qué contrato se mantiene, qué parámetros son ajustables, qué falta, cómo reproducir la prueba y cuál es la acción esperada. El agente actualizará las tareas relacionadas tras el merge conforme al Sistema de Trabajo.

Aviso informativo: nota cuando el cambio no afecta a otro. Entrega dependiente: notificación al consumidor y referencia reproducible. Coordinación: acuerdo antes de modificar un contrato. Bloqueo: informar motivo y condición de desbloqueo; recomendar tarea alternativa. Decisión colectiva: conservar resultado explícito y evidencia.

# C. Pipeline de producción

## 09. Siete capas de desarrollo

Las capas describen qué sostiene a qué; no son repositorios, ramas ni estados adicionales.

| Capa | Contenido | Referencia |
|---|---|---|
| 1. Infraestructura y herramientas | Ejecución, editor, pruebas, mediciones, perfiles de desarrollo y recursos. | Transversal |
| 2. Fundamentos físicos y espaciales | Escala, gravedad, masas, volúmenes, colisiones, fuerzas y superficies. | Lucho, Fabri, Gabi |
| 3. Mecánicas y sistemas | Alomancia, combate, IA, estados, progresión, interacción y cooperación. | Lucho; diseño compartido |
| 4. Comportamiento corporal | Rig, clips, IK, movimiento procedural, ragdoll y contactos. | Fabri |
| 5. Representación visual | Mallas, ropa, materiales, shaders, arquitectura e iluminación. | Gabi |
| 6. Presentación y feedback | VFX, audio, cámara, UI, avisos e impactos. | Compartido |
| 7. Experiencia y contenido | Encuentros, misiones, exploración, narrativa y recompensas. | Compartido |

Priorizar fundamentos reutilizables con representaciones reemplazables: collider frente a malla, rig frente a vestimenta, volumen de edificio frente a fachada, efecto funcional frente a shader. La separación no es absoluta: silueta, alcance percibido, escala y accesibilidad tienen consecuencias funcionales. Un cambio visual que las altere requiere revisión.

Una capa superior puede descubrir defectos en una inferior. No se espera a finalizar todas las inferiores para experimentar con las superiores. Sí se exige suficiente estabilidad de los contratos de los que dependa la producción definitiva.

## 10. Madurez M0–M4

Evaluar madurez por funcionalidad, sistema o familia de contenido; no por porcentaje de archivos, tareas ni líneas de código. La madurez es independiente de los estados de Git/tarea. No asignar una madurez real sin evidencias de auditoría.

| Nivel | Significado y evidencia mínima |
|---|---|
| M0 — Definición | Objetivo jugable, alcance, comportamiento esperado, dependencias, coordinación y prueba definida. |
| M1 — Prototipo funcional | Existe comportamiento experimental ejecutable, con placeholders permitidos; permite aprender si aporta valor y es viable. |
| M2 — Consolidación estructural | Comportamiento representativo comprobado; contratos físicos, espaciales, corporales, temporales o perceptuales necesarios estables; límites y ajustes conocidos; integración preliminar cuando aplique. |
| M3 — Producción integrada | Componentes requeridos por el alcance integrados; recursos definitivos o con calidad objetivo del hito, listos para aceptación. |
| M4 — Validación jugable | Criterios del hito comprobados: funcionamiento, Game Feel, legibilidad, balance, rendimiento, coherencia y cooperación cuando corresponda; aprobación humana. |

M2 es referencia general para autorizar producción dependiente definitiva. Los componentes independientes o con contratos suficientemente consolidados pueden anticiparse. M4 no equivale a calidad de lanzamiento ni congela el diseño para siempre. Los niveles pueden retroceder: reabrir y revalidar únicamente los componentes afectados y sus dependencias relevantes. No confundir que un contrato esté estable con que el sistema entero esté en M4.

## 11. Orden de intervención y pasadas productivas

No existe un orden universal Lucho → Fabri → Gabi. Determinar qué dependencia domina cada familia.

| Pipeline | Secuencia orientativa | Paralelismo temprano |
|---|---|---|
| Mecánicas, poderes y físicas | Intención jugable → prototipo funcional → contratos → integración → producción → playtest. | Gestos genéricos, conceptos de VFX y materiales mientras se exploran reglas. |
| Personajes y cuerpo | Proporciones y referencia → rig y malla representativa → controlador/colisiones → deformación y movimiento → variantes. | Fabri y Gabi trabajan coordinadamente; Lucho comprueba dimensiones. |
| Enemigos y combate | Rol táctico → IA y ataques provisionales → ventanas, alcance y rig → producción corporal y visual → encuentro. | Siluetas y animaciones experimentales desde diseño. |
| Escenarios | Concepto y layout → greybox → traversal → gameplay → arte y atmósfera → validación. | Kits, conceptos, materiales y geometría independiente. |
| Assets y sistemas visuales | Propósito → referencia → contratos si interactúa → producción → integración. | Assets decorativos independientes dentro del estándar. |
| Misiones y experiencias | Intención → objetivos y consecuencias → recorrido/encuentro provisional → validación del ritmo → producción narrativa y artística. | Historia, diálogo y conceptos antes de la implementación definitiva. |

Pasadas funcional, estructural, de integración, calidad y polish son objetivos de intervención, no nuevos estados administrativos. Pueden superponerse y repetirse. Cada tarea individual debe conocer su pasada y el resultado que busca.

**Referencia antes de escala:** validar un personaje, una familia de poderes, un enemigo, un módulo arquitectónico, una superficie/material, una estructura destructible, un conjunto de locomoción y una experiencia narrativa representativos antes de generar muchas variantes. No siempre requieren M4 para habilitar una variante; basta la estabilidad de los acuerdos de los que depende esa variante.

## 12. Iteraciones y Quality Gates

Los cuatro controles habilitan el siguiente trabajo, no certifican automáticamente que el siguiente estado de madurez ya fue alcanzado. Ejemplo: aprobar QG2 permite iniciar consolidación, pero M2 se registra cuando los contratos realmente están consolidados. Los Quality Gates complementan las aprobaciones y chequeos Git existentes.

| Gate | Evidencia que revisa | Decisión que habilita |
|---|---|---|
| QG1 | M0 definido, valor esperado, dependencias principales, alcance y experimento razonable. | Explorar hacia M1. |
| QG2 | M1 jugable, valor y viabilidad demostrables, limitaciones identificadas, costo de consolidación razonable. | Consolidar hacia M2; iterar, postergar o descartar si no corresponde. |
| QG3 | Evidencia de M2 en los acuerdos necesarios, referencia, dependencias fuertes resueltas, riesgos y restricciones conocidos. | Producción definitiva hacia M3; permite aprobación parcial por componente. |
| QG4 | M3 integrado, prueba representativa, aceptación funcional/corporal/visual y jugable según alcance. | Registrar M4 si cumple criterios y se obtiene aprobación. |

Los resultados posibles incluyen aprobar, aprobar con condiciones explícitas, iterar, postergar o descartar. Las condiciones pendientes no pueden quedar invisibles. Aprobación proporcional: responsable en asuntos aislados; revisión de afectados en cambios de interfaz; revisión/aceptación colectiva para decisiones compartidas; unanimidad cuando corresponde por 06. Las integraciones de poderes conservan la sesión de los tres acordada en el Sistema de Trabajo.

Evidencia proporcional: instrucciones reproducibles, resultados de chequeos, capturas, video, configuración, parámetros, limitaciones y métricas cuando sean útiles. Un video no prueba por sí solo Game Feel; requiere interacción humana. No aprobar por cumplimiento exclusivamente automático. Exigir calidad objetivo del hito, no perfección final anticipada.

Las iteraciones pueden ser exploratorias, correctivas o de refinamiento. Corregir primero defectos que impidan validar la experiencia. Registrar qué se aprendió, qué cambió y qué pruebas deben repetirse. No volver a ejecutar toda la producción si el cambio solo afecta una parte.

## 13. Dependencias y contratos productivos

### Tipos de dependencia

| Código | Definición | Inicio y cierre |
|---|---|---|
| D0 | Independiente. | Disponible sin espera; cierre por criterios propios. |
| D1 | Blanda: existe sustituto provisional. | Trabajar con placeholder compatible; cerrar tarea si ese era su alcance, sin fingir validación final de la funcionalidad. |
| D2 | Contractual: necesita definición estable, no necesariamente el componente terminado. | Iniciar cuando existe acuerdo consumible; comprobar compatibilidad al integrar. |
| D3 | Fuerte: necesita el resultado real de otro componente. | Esperar fundamento integrado y suficientemente maduro para esa tarea; cambiar de frente si está bloqueada. |

### Categorías de contratos

| Código | Categoría | Contenido mínimo cuando aplique |
|---|---|---|
| C1 | Funcional | Activación, entradas, condiciones, salidas, estados, consecuencias, restricciones e interacciones. |
| C2 | Físico | Unidades, masa, fuerza, resistencia, colisiones, fricción, material, anclaje y comportamiento. |
| C3 | Corporal | Rig, articulaciones, proporciones, pose, deformación, puntos de anclaje, compatibilidad y rangos. |
| C4 | Temporal | Anticipación, activación, impacto, ventanas activas, recuperación, interrupciones y sincronización. |
| C5 | Espacial | Escala, dimensiones, pivotes, alcance, zonas de contacto, rutas, accesibilidad y distribución de anclajes. |
| C6 | Perceptual | Información visual, corporal y sonora; señales, silueta, peligros, estados y claridad cooperativa. |
| C7 | Rendimiento | Costos y límites de geometría, materiales, físicas, animaciones, VFX, red y recursos según el caso. |

Aplicar solo categorías necesarias. Organizar contratos globales (escala, rig base, lenguaje visual), por familia (humanoides, proyectiles, edificios) y particulares (un poder, personaje u objeto). Referenciar la definición común; no repetirla. Usar documentos existentes y crear uno compartido solo si facilita reutilización y evita dispersión. No imponer siete archivos por funcionalidad.

Distinguir acuerdos experimentales (solo exploración), provisionales (trabajo reversible/adaptable) y estables (producción dependiente autorizable). Precisar qué parámetros son fijos, ajustables dentro de márgenes, relativos o condicionales. Estable no significa inmutable; modificar fuera del contrato exige análisis de impacto. Documentar productor, consumidores, garantías, valores/rangos, placeholder permitido, prueba, revisión vigente y pendientes cuando sean relevantes.

### Contrato de habilidades existente

Conservar `skill_id` como identificador común. Lógica emite `cast:start`, `cast:hit`, `cast:end`, `impact`; gesto utiliza tabla `skill_id → clip, tramo, cuadro del golpe`; VFX utiliza tabla `skill_id → efecto por evento`. Si falta entrada, postura neutra y destello genérico. El registro `docs/habilidades/<skill_id>.md` concentra metal, antecedente, contrato, componentes y tareas relacionadas.

La semántica exacta de cada evento se comprobará antes de ampliar el contrato: comienzo del lanzamiento, instante de ejecución, finalización y contacto físico no son necesariamente el mismo acontecimiento. Acordar qué ocurre con fallos, cancelaciones, múltiples impactos, acciones sostenidas y red cuando corresponda; la lógica funcional resuelve el resultado real, los consumidores representan los eventos acordados. No agregar identificadores ni eventos por conveniencia de un único componente sin revisar consumidores.

La posibilidad aprobada de reutilizar o marcar como no aplicable un gesto/VFX requiere que la integración registre explícitamente esa resolución, evitando tareas ficticias. El Sistema de Trabajo original dispara integración al mergear las tres partes: adaptar la condición de forma coordinada en la skill `tarea` para que todas las partes requeridas estén resueltas (producción, reutilización o no aplicable aceptado). No alterar silenciosamente la automatización. Mantener los estados oficiales.

## 14. Cambios, retrabajos y deuda productiva

| Impacto | Criterio | Tratamiento |
|---|---|---|
| I0 — Aislado | No cambia contrato ni trabajo ajeno. | Autonomía, prueba propia. |
| I1 — Paramétrico | Ajuste dentro de límites acordados. | Prueba selectiva y aviso si afecta percepción/consumidores. |
| I2 — Transversal | Cambia acuerdos utilizados por otras disciplinas o funcionalidades. | Coordinar, analizar costo, aprobar según 06, adaptar dependientes. |
| I3 — Estructural | Cambia fundamento ampliamente reutilizado o dirección/alcance. | Alternativas, análisis completo, unanimidad antes de comprometer producción. |

Clasificar por impacto real, no por cantidad de archivos. Evaluar valor jugable, costo directo, adaptación ajena, validación, oportunidad perdida y mantenimiento futuro. No conservar por costo hundido ni reconstruir por novedad técnica. Preferir ajuste y ampliación compatibles; si no bastan, planificar migración del contrato e identificar consumidores y pruebas.

Reuse First: conservar → reutilizar/ajustar → extender → adaptar → refactorizar → reemplazar/retirar si está justificado. No generalizar prematuramente un sistema para hipotéticos usos futuros. Los experimentos sobre una base consolidada deben aislarse y no obligar a otros a adaptar sus recursos hasta aprobación. Proteger contratos durante producción masiva sin congelarlos para siempre.

Deuda productiva: cualquier placeholder, limitación de colisión, transición faltante, modelo temporal, balance provisional, señal insuficiente, integración incompleta o costo de rendimiento que deba resolverse. Registrar en tareas/notas existentes, con criterio de resolución. Crítica: detener producción dependiente; alta: resolver en hito actual; media: próximo refinamiento; baja: pendiente mientras no perjudique el objetivo. Estas etiquetas describen impacto de deuda; convertirlas a las prioridades oficiales alta/media/baja de las tareas (no crear un cuarto estado de prioridad).

Distinguir retrabajo exploratorio, correctivo, evolutivo y estructural de desperdicio por descoordinación, producción prematura, duplicación o perfeccionismo. Claude debe advertir antes de generar trabajo innecesario. Al cambiar un fundamento, identificar afectados directos e indirectos, revisar madurez y volver a comprobar criterios pertinentes.

# D. Producción de contenido

## 15. Mecánicas y físicas

### Filosofía

Física sistémica estilizada: utilizar masa, fuerzas, gravedad, inercia y contacto de manera coherente, pero introducir ajustes deliberados si el realismo literal vuelve el control tosco o aburrido. El dominio de la habilidad es prioritario siempre que preserve el Game Feel. Las asistencias deben facilitar la expresión de la intención (por ejemplo, input buffering, coyote time, tolerancias de contacto, IK, control aéreo); no sustituir decisiones tácticas. Son técnicas a evaluar, no obligaciones ni parámetros aprobados.

### Jerarquía de fundamentos

| Nivel | Función |
|---|---|
| F1 | Fundamentos universales: unidades, escala, masa, gravedad, tiempo, fricción, resistencia, colisión. |
| F2 | Comportamientos: acelerar, frenar, caer, rebotar, colisionar, balancearse, transferir impulso. |
| F3 | Primitivas reutilizables: empujar, atraer, lanzar, detectar, golpear, bloquear, interrumpir, agarrar y aplicar estados. |
| F4 | Sistemas compuestos: combate, movimiento alomántico, destrucción, IA, cooperación y progresión. |
| F5 | Interacciones emergentes: combinación de poderes, jugadores, enemigos y entorno. |

No crear un framework universal antes de comprobar usos reales. Auditar lo existente: la migración documenta controlador cinemático, BVH, salto, dash, voltereta, agarre, natación, deslizamiento, moneda, empujes, tirones, anclajes, objetos dinámicos, destrucción y sentidos. Se reportan limitaciones en colisión con cuerpos despiertos, casas, escaleras y ciertas interacciones. El agente reproducirá las pruebas antes de asignar madurez. La regla histórica de que objetos livianos se desplazan y los fijos o pesados desplazan al jugador merece conservación si supera validación; no imponer simulación pura sin evidencia.

Movimiento y combate coevolucionan: validar una muestra de locomoción, parkour y vuelo dentro de encuentros, no completar todos los movimientos fuera del combate. Probar cambios de dirección, aterrizajes, esquivas, transición ataque-vuelo, fuerzas externas, recuperación de control y uso de poderes mientras se mueve. Lucho coordina fundamentos físicos; Fabri y Gabi consolidan representación y restricciones compartidas.

### Destrucción de cobertura amplia y protección funcional

La decisión aprobada no es destrucción únicamente cosmética ni confinada a unos pocos objetos: se busca destructibilidad táctica con cobertura generalizada de la mayoría de elementos elegibles. Implementar progresivamente; no fijar porcentaje arbitrario ni hacer que todo el mundo simule simultáneamente.

| Categoría | Tratamiento | Ejemplos orientativos |
|---|---|---|
| E1 — Completamente destructible | Rotura, desplazamiento y pérdida de integridad. | Cajas, muebles, ventanas, accesorios. |
| E2 — Parcialmente destructible | Permitir brechas, pérdida de cobertura y modificación de rutas dentro de límites. | Muros, techos, puertas, fachadas y estructuras. |
| E3 — Protegido funcional/narrativo | Conservar función esencial; daño parcial o visual si es coherente. | Objetivos indispensables, conexiones y elementos necesarios para la historia. |
| E4 — Fundamento permanente | No simular su modificación salvo mecánica expresamente diseñada. | Terreno base y estructuras de continuidad espacial. |

Destructibilidad por defecto para elementos elegibles, protección mínima justificada, comportamiento diferenciado por material, lectura clara y continuidad de la misión. Evaluar el entorno intacto y modificado: navegación, zonas de contacto, anclajes, coberturas, estados de objetivos, IA y consecuencias para todos los participantes. Definir restauración y persistencia por tipo de daño antes de comprometer misiones dependientes. Una destrucción no prevista nunca debe impedir indefinidamente completar la historia.

La estrategia histórica de ciudad dormida, despertar local, límite de estructuras activas y consolidación de escombros estáticos es una hipótesis de escalabilidad útil. Verificar colisiones y representación de ruinas antes de ampliarla. El antiguo fallback sin WebGPU elimina destrucción física: no es equivalente para el alcance aprobado. H1 deberá comparar exigir WebGPU con un fallback funcional equivalente (aunque de menor fidelidad visual). No admitir una configuración en que desaparezca una oportunidad táctica obligatoria; la decisión de requisitos mínimos se basará en pruebas (27–28).

## 16. Habilidades y sistemas de magia

### Alcance de producción

| Metal activo | Identidad principal |
|---|---|
| Acero | Repulsión, impulso, monedas y control espacial. |
| Hierro | Atracción, anclajes, desplazamiento y desarme. |
| Peltre | Potenciación física, resistencia y combate directo. |
| Estaño | Percepción sensorial, información y anticipación. |
| Cinc | Enardecimiento y control emocional. |
| Latón | Aplacamiento y modificación de amenazas. |
| Cobre | Ocultación, sigilo y protección frente a detección. |
| Bronce | Detección, información, rastreo y contramedidas. |

Atium: pausado, sin filosofía jugable definitiva. Feruquimia: pausada hasta consolidar alomancia. Segunda etapa de alomancia: pausada. Mantener referencias y recursos, no activar producción. La lista exacta de habilidades activas se confirmará al sembrar el registro; no inferir qué es segunda etapa por nivel, orden, nombre o cantidad sin evidencia. El inventario de `SISTEMA_DE_TRABAJO.md` es 48 + 6 = 54; reconciliar con el borrador de árbol y los identificadores reales de `godot`. Las 36 combinadas históricas no se programan por defecto.

### Familias productivas

Organizar la presentación al jugador por metales, y la producción por familias mecánicas combinables. H1 fuerzas/desplazamiento; H2 proyectiles; H3 potenciaciones; H4 estados/emociones; H5 percepción; H6 ocultación/sigilo; H7 defensa/protección; H8 áreas y múltiples objetivos; H9 anticipación temporal (referencia futura, no producción activa). Estas H de familia son una clasificación conceptual, no confundir con identificadores H0–H6 del roadmap; usar nombres de familia en el backlog para evitar ambigüedad.

Producir poderes representativos de varios metales antes de completar arbitrariamente un árbol. Secuencia orientativa: acero/hierro/peltre para fuerzas y combate; estaño/cobre/bronce para información, sigilo y contramedidas; cinc/latón para estados y control estratégico. Anticipar una habilidad de otro grupo si desbloquea una prueba relevante. No forzar orden rígido ni terminar todos los poderes de un metal antes de otro.

Cada habilidad debe expresar identidad y utilidad, con modalidad activa instantánea, sostenida, pasiva, reactiva, persistente o combinada según diseño. Evaluar lógica, gesto, VFX y feedback sonoro/UI. Reutilización directa si es adecuada; variación parametrizada si aporta diferencia; recurso específico si requiere identidad o comportamiento propio. Componentes no aplicables deben resolverse explícitamente en el registro y la integración. No producir 54 gestos o 54 efectos exclusivos por obligación administrativa.

### Progresión y libertad del jugador

No existen clases ni roles impuestos. El jugador elige cómo invertir sus recursos y qué equipar: daño, resistencia/tanque, movilidad, sigilo, apoyo, curación, debilitamiento, híbrido o generalista. Los estilos de maestros, recomendaciones y configuraciones sugeridas son información opcional. No obligar al grupo a reunir tanque/sanador/daño; ofrecer rutas y respuestas tácticas compatibles con configuraciones diversas. La libertad no elimina costos, prerequisitos ni oportunidades perdidas de especialización. Diseñar utilidad real de apoyo y control, no solo daño. Curación es un estilo deseado; su mecanismo concreto permanece abierto dentro del alcance activo, sin reactivar feruquimia automáticamente.

Combinar mejoras cuantitativas, físicas, temporales, espaciales, cualitativas y cooperativas. Priorizar nuevas posibilidades y conservar valor de capacidades básicas; no volver irrelevante al jugador de menor nivel. El plan histórico propone 100 puntos máximos, cinco niveles por poder, tres puntos iniciales en empuje/tirón/moneda y reasignación. Son antecedentes que se validarán antes de fijar balance, teclas, ranuras, costos o requisitos. Existen contradicciones entre borradores de controles/ranuras (10/12) y niveles de desbloqueo antiguos; no migrar literalmente ambos.

Priorizar combinaciones emergentes (por ejemplo, control de posición y ataque coordinado) frente a crear una habilidad por cada interacción. Combinaciones diseñadas solo cuando aporten comportamiento diferencial y estén aprobadas dentro de la etapa activa. Mantener matriz de interacciones relevantes basada en riesgo: poderes entre sí, estados, contramedidas, objetos, enemigos, destrucción y varios jugadores. No probar exhaustivamente el producto cartesiano de todos los poderes; priorizar casos críticos y regresiones.

Pipeline por habilidad: M0 propósito y rol → M1 prototipo → M2 contratos de comportamiento, tiempo, física y percepción → M3 componentes integrados → M4 aceptación de utilidad, control, claridad, interacciones, balance, cooperación y rendimiento según alcance. El registro debe distinguir antecedentes de Godot, implementación web, recursos reutilizables, tareas, madurez y evidencias.

## 17. Personajes, estructuras corporales y equipamiento

Sistema híbrido reutilizable: clips reales, procedural, IK, reacciones físicas y ragdoll. Conservar el monigote como herramienta de diagnóstico y desarrollo; no presuponer que su rig puede trasladarse directamente a una malla riggeada. Separar controlador físico (Lucho), estructura corporal (Fabri) y malla/representación (Gabi), coordinando collider, zonas de impacto, deformación y puntos de contacto.

Rig humanoide base, variaciones compatibles (proporciones esbeltas, robustas, grandes o pequeñas cuando proceda) y rigs específicos para criaturas que lo requieran. No vincular constitución física a clases RPG. Contrato corporal: pose, jerarquía y nombres de huesos, orientación, escala, proporciones, bind pose, skinning, puntos de anclaje, rangos de articulación, colisiones, retargeting, costo y compatibilidad de clips. Acordar parámetros fijos y márgenes; elegir formato de exportación a partir de una prueba real.

**Referencia temprana:** recuperar o crear un humanoide representativo, integrar con el controlador web y comprobar reposo, carrera, giro, salto, frenado, deslizamiento, esquiva, agarre, vault, aterrizaje, empuje/tirón, vuelo/balanceo, ataque, impactos, ragdoll y recuperación. No requiere todos los clips ni aspecto definitivo del protagonista. Probar deformaciones, pies/manos, diferencias de proporciones y correspondencia con colisiones. Validar transferencia antes de producir decenas de modelos y animaciones. Si el monigote no sirve como rig final, conservar sus comportamientos que puedan adaptarse y el propio monigote como herramienta; comparar soluciones antes de reconstruir.

`PERSONAJES.md` describe compatibilidad Mixamo en Godot y biblioteca de Vin, no compatibilidad certificada con el monigote web. `BIBLIOTECA_ANIMACIONES.md` documenta clips, tramos y golpes históricos. Auditar modelos de Meshy, Rigify, clips, licencias y herramientas de Blender; verificar mallas y bind poses de los archivos reales. Seleccionar, adaptar o descartar según calidad y reutilización.

### Equipamiento visual modular

Personajes narrativos con identidad propia; jugadores con representación modular ampliable, sin compromiso de un editor de anatomía completo en la etapa actual. Mantener la selección de poderes desacoplada de la apariencia. La base corporal puede compartir esqueleto y animaciones con prendas compatibles.

| Recurso | Método recomendado |
|---|---|
| Ropa deformable | Mallas independientes con pesos compatibles con el rig del cuerpo. |
| Armas y accesorios rígidos | Sockets/puntos de anclaje a huesos, con orientación y escala acordadas. |
| Variaciones | Materiales, texturas, colores y desgaste configurables. |
| Capas, faldones, mistcloaks | Huesos secundarios, resortes y procedural; simulación completa de tela selectiva si se justifica. |
| Sets | Composición de piezas compatibles, no duplicación del personaje entero. |

Slots orientativos: cabeza, torso interior/exterior, piernas, manos, pies, espalda, cintura y armas. Definir incompatibilidades por capa, ocultación de regiones corporales cubiertas, tallas/familias, clipping, colisiones simplificadas, LOD y anclajes. Ropa fusionada o pintada en la textura no es automáticamente intercambiable; probar separación/adaptación. La capa no debe atravesar sistemáticamente el cuerpo ni degradar la movilidad. La propiedad metálica del equipo es funcional, no deducida del shader; Lucho valida efectos alománticos si corresponden. No se exige que todas las prendas tengan estadísticas.

Orden: auditoría → cuerpo/rig de referencia → dimensiones y sockets → prenda deformable y accesorio de referencia → pruebas de animaciones, vuelo, ragdoll y cambio de set → producción de familias. Gabi y Fabri colaboran en skinning; Lucho en propiedades físicas. Complejidad variable: jugadores y jefes de alta expresividad; enemigos comunes reutilizan; NPC ambientales y distantes se simplifican sin alterar resultados relevantes de combate.

### Developer Panel (ampliación de 17, confirmada en 18)

Una sola simulación, perfiles de desarrollo conmutables sin modificar reglas ni reiniciar estado. Evitar versiones separadas del juego. No basta esconder mallas: evitar cargas, actualización, shaders, posprocesado y sombras innecesarias, manteniendo recursos de simulación activos.

| Perfil | Visualización y objetivo |
|---|---|
| Funcional | Geometría simplificada, colisiones, fuerzas, trayectorias, anclajes, hitboxes/hurtboxes y métricas; sin coste gráfico innecesario. |
| Corporal | Monigote, huesos, IK, contactos, estado de animación, modelos y equipo opcionales; entorno simplificado. |
| Artístico | Modelos, materiales, shaders, iluminación, VFX y herramientas de inspección. |
| Completo | Experiencia final integrada y medición real. |

Controles individuales y presets personales, con indicadores claros de modo de prueba. Herramientas de cámara lenta/cuadro a cuadro, visor de clips, selector de personaje/equipo y comparación de variantes cuando aporten valor. Cualquier herramienta que altere el tiempo o parámetros funcionales será un modo de prueba explícito, distinto de cambiar visualización; no confundir sus resultados con juego normal. Mantener física WebGPU si la prueba necesita destrucción, incluso en vista simplificada. No depender del modo completo para probar lógica; no aprobar Game Feel, arte o rendimiento final solamente con modo simplificado. Separar Developer Panel de la interfaz de jugador final.

## 18. Animaciones y Game Feel

### Producción por capas

| Capa conceptual | Función |
|---|---|
| Locomoción | Reposo, marcha, carrera, saltos, desplazamientos. |
| Postura | Orientación de torso, postura de combate, estado y equipo. |
| Acción | Ataques, gestos, habilidades. |
| Procedural/IK | Contacto, orientación, adaptación física y correcciones. |
| Reacciones | Impactos, desequilibrio, ragdoll y recuperación. |
| Movimiento secundario | Ropa, capas, accesorios y detalles. |

Estas capas no prescriben orden técnico fijo de evaluación. Usar máscaras, blends, transiciones, prioridades e interrupciones según acción. Evitar el producto de todas las combinaciones locomoción × poderes. Acciones incompatibles requieren clips completos o tratamiento específico; no sacrificar calidad por reutilización. Modelo híbrido de desplazamiento con predominio de controlador físico; Root Motion selectivo en ataques, interacciones y secuencias donde aporte control o expresividad, respetando colisiones, fuerzas y sincronización.

### Biblioteca amplia, objetivo permanente de Fabri

| Familia | Cobertura que se ampliará progresivamente |
|---|---|
| Locomoción terrestre | Idle, marcha, carrera, sprint, aceleración, frenado, giros, strafing y cambios direccionales. |
| Parkour | Vaults, escalada, bordes, agarres, desplazamientos en muros, obstáculos y pérdida/recuperación de equilibrio. |
| Vuelo alomántico | Despegue, aceleración, giro, frenado, impulso, posturas, caída, maniobras evasivas y transición vuelo-combate. |
| Balanceo | Suspensión, oscilación, liberación, transferencia de anclajes. |
| Aterrizaje | Suave, violento, rodado, direccional, ajuste a superficie y recuperación. |
| Combate terrestre/aéreo | Ataques, combos, defensa, contraataque, esquiva, proyectiles, acciones simultáneas. |
| Interacción ambiental | Agarrar, trepar, empujar, levantar, arrastrar y manipular. |
| Reacciones físicas | Tropiezos, impacto, aturdimiento, caída, ragdoll y retorno al control. |
| Sigilo | Posturas, pasos silenciosos, bordes y desplazamientos junto a obstáculos. |
| Equipamiento | Equipar, desenfundar, guardar, manipular. |
| Expresión/social | Respiración, reposo, cansancio, heridas, gestos, diálogos y acciones especiales. |

El abanico debe ser amplio porque el personaje se mueve e interactúa continuamente. No es una lista de clips obligatorios para H1. Priorizar responsividad, continuidad entre acciones, expresividad, adaptación física, naturalidad/peso y detalle secundario. Adaptar a velocidad, dirección, altura, superficie, fuerza, apoyos y acción posterior. No basta probar cada clip aislado: probar secuencias, transición y control real. Fabri coordina la biblioteca como frente permanente desde H1 hasta H6.

Reutilizar clips históricos y horneados, cortes, poses, velocidad, eventos y compatibilidad de rig. Cada clip/variante relevante registra origen/licencia, familia corporal, tramo, hit frame, condiciones, máscara y consumidores. No editar manualmente inventarios generados sin definir su fuente. Usar `bake-clips.mjs` y el worktree previsto por Sistema de Trabajo; preservar resultado `clips.json` según dicho documento. Auditar los huecos de claves y gestos (ver 29).

Contratos temporales: anticipación, ejecución, ventanas activas, recuperación, cancelaciones y evento real de impacto. Una acción que falla no debe reproducir feedback de daño confirmado. Golpes múltiples y sostenidos requieren semántica explícita. Matriz de compatibilidad progresiva: correr + poder, vuelo + moneda, caída + activación, ataque + esquiva, reacción a impacto y ragdoll. El criterio es comportamiento jugable acordado, no una prioridad universal rígida.

Evaluar Game Feel desde M1 (control y respuesta), M2 (tiempos y transiciones), M3 (feedback integrado) y M4 (encuentros reales). Aprovechar salas permanentes `?sala=` y herramientas de animación/movimiento existentes. Ampliar laboratorios cuando tengan uso recurrente; no convertir cada prueba temporal en una escena permanente. Validar contactos, deslizamiento de pies, saltos de pose, clipping, sincronización, pérdida de control y secuencias de maniobras en el personaje de referencia.

## 19. Assets, materiales y dirección artística

**Estilo pictórico de fundamentos realistas, con énfasis pronunciado en realismo oscuro y su mensaje.** Proporciones y materialidad creíbles; geometría y shaders estilizados cuando mejoren identidad, reutilización y rendimiento. No estética caricaturesca o infantil; comunicar opresión, decadencia, peligro, misterio, desigualdad y monumentalidad a través de arquitectura, superficies, composición e iluminación, no simplemente oscurecer toda la imagen. Ceniza, bruma, metal y contraste entre distritos nobles, skaa e industriales son rasgos distintivos. Mantener legibilidad en combate.

Gabi coordina una Art Bible progresiva aprobada por los tres. Contendrá referencias, nivel de estilización, siluetas, paletas y contrastes, arquitectura/regiones, materiales, vestimentas, alomancia, iluminación, atmósfera, destrucción y restricciones de rendimiento. No esperar a tener toda la guía para crear referencias. Validar una sección urbana funcional y un personaje representativo antes de escalar.

Kits modulares + generación procedural + recursos exclusivos donde importe la identidad. Familias orientativas: residencial skaa/noble, industrial, militar, comercial, rural y monumental. Acordar escala, pivotes, encastres, niveles, huecos, colisiones, materiales y variantes. Generación procedural dirigida, sin convertir una distribución aleatoria de edificios en Level Design definitivo. Mantener geometría reutilizable, instancias/fusiones apropiadas, LOD y recursos editables de origen separados de sus versiones optimizadas.

Separar material visual (color, roughness, textura, deterioro, shader) de material funcional (masa, fricción, resistencia, metal, destrucción); ambos deben comunicar coherentemente. Familias reutilizables de piedra, madera, metal, tela, vidrio y terreno, parametrizadas por ceniza, desgaste, humedad o suciedad cuando convenga. No crear un shader por asset. Para E1/E2/E3, definir comportamiento de fractura, colisiones, fragmentos, conexiones y estado visual; aprovechar sistemas comunes de fragmentación en lugar de modelar manualmente todas las variantes intacto/dañado/destruido.

Detalle según importancia, distancia e interacción. Personaje, enemigo y objeto táctico cercano pueden necesitar mayor prioridad que un edificio lejano. Los niveles gráficos no eliminan señales, coberturas o anclajes necesarios. Iluminación ambiental, funcional y narrativa; bruma y ceniza no deben ocultar peligros arbitrariamente. Un efecto de oscuridad o visibilidad reducida intencional requiere reglas y contramedidas. Controlar ruido visual de varios jugadores.

Pipeline: propósito y referencia → bloqueado geométrico/escala → contratos aplicables → modelado, material y variantes → integración → validación de interacción, estilo, rendimiento y destrucción. Assets decorativos siguen versión ligera. Registrar procedencia, licencia, fuente editable, familia, madurez, dependencias, variante optimizada y ubicación efectiva; no duplicar inventarios. Gabi coordina auditoría y biblioteca; Fabri/Lucho revisan contratos consumidos.

## 20. Escenarios, mundo y Level Design

Mundo híbrido dirigido. Conservar la escala y ubicaciones existentes como base visual; consolidar zonas jugables representativas antes de ampliar o refinar masivamente. El entorno es extensión de combate, movimiento, alomancia, sigilo y estrategia; no es decoración.

Diseño tridimensional: combinar según propósito calles, interiores, fachadas, tejados, espacio aéreo, sótanos y túneles. Ofrecer diferentes aproximaciones (frontal, sigilo, vuelo, parkour, modificación de obstáculos, control) sin exigir composición fija. Las rutas deben permitir decisiones, no tener exactamente el mismo costo o beneficio. Un objetivo principal debe tener solución viable bajo las reglas aprobadas; no exigir que toda build resuelva toda interacción de la misma forma. El grupo puede separarse cuando lo permita la misión; validar coordinación y límites de red.

Distribuir anclajes como infraestructura: postes, elementos metálicos arquitectónicos, objetos proyectables, rejas y mecanismos. Definir acceso, alcance, resistencia, densidad, rutas de escape, consecuencias de destrucción y justificación estética. Incluir zonas de metal escaso como desafío intencional con alternativas. Verificar recorridos y posiciones mediante gameplay representativo, no solo vista aérea o captura.

| Familia de zona | Énfasis |
|---|---|
| Urbana densa | Verticalidad, parkour, combate aéreo, interiores y múltiples rutas. |
| Residencial | Exploración, población, arquitectura modular. |
| Industrial | Maquinaria, metales, riesgos y destrucción. |
| Militar | Coberturas, fortificaciones y encuentros. |
| Rural/transición | Espacios abiertos, distancias, anclajes disponibles y amenazas. |
| Narrativa/jefes | Control intencional del ritmo, presentación y reglas del encuentro. |

Pasadas flexibles: concepto → layout → greybox → traversal → gameplay → art → atmosphere → validación integrada. Gabi aporta identidad y materiales desde concepto; Fabri coordina recorrido y pruebas corporales; Lucho garantiza propiedades físicas, anclajes, IA y destrucción; los tres validan encuentros. Pasadas pueden solaparse según D0–D3.

**Zona de referencia:** escoger sección existente de Luthadel con calles, desniveles, edificios de alturas variadas, un interior, tejados, anclajes, objetos desplazables, coberturas y destrucción. Probar movimiento terrestre, parkour, vuelo/transferencia de anclaje, combate, rutas alternativas, colisiones, objetivos después de destruir y cambios de recorrido de IA. Integrar estética pictórica oscura y medir rendimiento en condiciones representativas. No construir las 1.900 casas de nuevo; primero validar método de conversión de una familia. El foso, plaza, taller de Clubs y mercado son candidatos a reutilización para experiencias posteriores, según auditoría y narrativa.

Toda ampliación deberá comprobar que puede mantenerse el estado jugable de edificios modificados y que la arquitectura protegida conserva accesibilidad. Evitar escalas y distancias arbitrarias; derivarlas de pruebas de movimiento, alcances, IA y número de jugadores. Registrar áreas aún visuales sin colisión como deuda, no como mundo jugable terminado.

## 21. Enemigos, IA y sistemas de combate

Combate sistémico híbrido: ejecución, estrategia, entorno, alomancia, movilidad y progresión. La dificultad aumenta mediante patrones, combinación de acciones, posicionamiento, contramedidas, coordinación y ventanas de oportunidad, complementados por vida, daño y resistencia. No adoptar una filosofía punitiva por defecto; sí exigir práctica y dominio. Enemigos de nivel superior deben poder ser vencidos por habilidad en situaciones razonables; no prometer que cualquier build pueda derrotar a cualquier jefe desde nivel inicial.

### Familias y complejidad de IA

| Familia | Comportamiento representativo |
|---|---|
| Combatiente directo | Persecución, posicionamiento, ataque cuerpo a cuerpo. Soldado/guardia. |
| Pesado | Fuerza, masa, ataques amplios, destrucción. Koloss. |
| A distancia | Proyectiles, separación, coberturas. Lanzamonedas. |
| Contramedidas | Equipamiento y estrategias antialománticas. Mataneblinos. |
| Móvil | Parkour, altura, vuelo y anclajes. Alománticos. |
| Avanzado | Patrones combinados, adaptación y poderes. Inquisidores/jefes. |
| Apoyo/control | Potenciaciones, protección, información o estados según capacidad disponible. |

Niveles conceptuales IA1 ambiental; IA2 combate funcional; IA3 táctico; IA4 adaptativo. No todos necesitan la máxima complejidad. Percepción → interpretación → decisión → acción → evaluación → actualización. Usar información que el enemigo pueda conocer por visión, oído, memoria, poderes o comunicación. Evitar lectura omnisciente y reacciones imposibles salvo capacidad justificada. Reutilizar capacidades de persecución, búsqueda, cobertura, estados, proyectiles, movimiento y coordinación; no imponer una implementación técnica concreta antes de auditar.

Los enemigos deben reaccionar a rutas y coberturas modificadas, utilizar anclajes y materiales si su identidad lo permite, perseguir verticalmente o destruir obstáculos si son capaces. Validar navegación tras destrucción, pérdida de objetivo, recuperación, límites de persecución y situaciones de atasco. Contramedidas a una especialización no deben inutilizar sistemáticamente toda la build; conservar alternativas ambientales y cooperativas.

### Jefes y dificultad objetivo

Jefes con IA más agresiva que la media: iniciativa frecuente, presión sostenida, encadenamiento de acciones, reposicionamiento y respuesta a estrategias repetitivas. Agresividad no es spam ni invulnerabilidad arbitraria. Mantener señales legibles, ventanas de respuesta exigentes, oportunidades de contraataque y pausas cuando el diseño las requiera. El error tiene consecuencias, pero no necesariamente muerte inmediata. Permitir aprendizaje y recuperación; medir satisfacción y progreso del jugador, no solo número de muertes.

Cada jefe define identidad, mecánica central, patrones, fases cuando aporten valor, contramedidas, escenario, ataques en diferentes alturas, cooperación y presentación. Aprovechar `LORD_RULER.md` como antecedente de 29 poderes y señales, no migrarlo entero ni activar poderes pausados. Su estado es histórico. No comenzar por el Lord Legislador; auditar primero un soldado, un koloss y un lanzamonedas (o alternativas representativas más maduras), y un encuentro mixto. Más adelante un jefe representativo de mayor agresividad para H3/H4 cuando existan sus dependencias.

### Contratos y lenguaje de combate

Anticipación, ventana activa, impacto, recuperación y cancelación definidos por ataque. Correspondencia entre daño real, pose, VFX, sonido y volumen de peligro. Los golpes comunes pueden leerse por animación; los poderes y ataques de gran área pueden necesitar telegraphs. El antecedente de Lord Legislador propone rojo para zonas de daño, destello blanco en el impacto y auras por metal; reutilizar la intención y distinguir forma, ritmo y sonido además de color. Los tiempos, colores y alcances históricos son referencias a validar, no especificación universal aprobada. Ataques fuera de cámara deben comunicar amenazas relevantes sin llenar la pantalla.

Escalado cooperativo híbrido (cantidad, composición, comportamiento, patrones, estadísticas y oportunidades) según tamaño del grupo, dentro de presupuesto. No limitarse a multiplicar vida/daño ni aumentar secretamente dificultad por buen desempeño del jugador. Los valores históricos de +50% de enemigos y +60% de vida del jefe por jugador extra son hipótesis a medir, no fórmula aprobada. Ajustar encuentros y recursos de modo que estilos ofensivos, resistentes, móviles, apoyo o control tengan posibilidades reales.

Pipeline: rol y concepto → comportamiento provisional → contrato de rig, alcance, estados y ataque → animaciones, modelo, feedback e integración → encuentro representativo → validación conjunta. Lucho coordina IA/combate, Fabri movimiento/ventanas, Gabi silueta y percepción. Aceptación: consistencia, patrones aprendibles, capacidad de respuesta, desafío, diversidad táctica, ausencia de bloqueos, correspondencia funcional-visual y rendimiento/cooperación. No aprobar por calidad visual aislada.

## 22. Historia, narrativa y misiones

Conservar estructura narrativa de `HISTORIA.md`: historia alternativa en el mismo universo, persecución por tejados, captura y foso, fuga/despertar alomántico, Sazed y taller de Clubs, maestros opcionales, apertura del mundo. Introducir sistemas naturalmente en situaciones jugables; resolver la captura guionada de modo que dominar el movimiento no parezca inútil. Los maestros (Volador/Spook, Peleador/Ham, Manipulador/Breeze, Sigiloso/Clubs) son recomendaciones, nunca selección de clase obligatoria.

Columna principal histórica: 1 tejados y foso; 2 taller de Clubs; 3 primeros koloss; 4 koloss jefe; 5 ejército koloss Puerta Este; 6 ejército humano, mataneblinos y brumosos; 7 obligadores; 8 inquisidor; 9 escolta mixta; 10 baile y casas nobles; 11 Mistborn de las casas; 12 Lord Legislador. `HISTORIA_FLUJO.md` y `historia_mapa.html` son salidas generadas de referencia; no editarlas manualmente como fuente narrativa. El orden de la historia no es el orden obligatorio de producción.

Historia principal estructurada, objetivos reutilizables, decisiones con consecuencias inmediatas, diferidas y sistémicas, y experiencias emergentes. Usar puntos de convergencia que preserven estados y relaciones sin multiplicar toda la campaña. Mantener cuatro accesos históricos a Kredik Shaw y consecuencias sobre enfrentamiento final como objetivos narrativos, no producción prioritaria automática. No permitir que muerte de NPC, destrucción o decisión ordinaria deje la campaña imposible de completar; validar rutas alternativas y avisos sobre consecuencias. El diseño histórico vincula consecuencias secundarias a principales completadas, no tiempo real; conservar como referencia hasta decidir reglas de versión.

Familias de misión: combate, infiltración, exploración, rescate, persecución, supervivencia, investigación, interacción social, manipulación ambiental y defensa. Combinar objetivos reutilizables y soluciones según build; no escribir una misión diferente por cada estrategia posible. Gabi coordina narrativa y presentación, Fabri recorrido/ritmo, Lucho estados y objetivos; diseño y decisiones relevantes compartidos.

Cooperativo: líder gestiona progreso con consulta y posibilidad de votación en decisiones relevantes; no votar cada diálogo. Líder conserva autoridad final/desempate según diseño propuesto; registrar decisiones compartidas. Separar estado narrativo del grupo y construcción individual. La persistencia, reingreso y reglas exactas se prueban en 28.

Presentación mediante diálogo, narrativa ambiental, rumores, documentos/cuaderno, secuencias dentro del motor y cinemáticas selectivas. No producir masivamente escenas prerenderizadas antes de probar ritmo y gameplay. Auditar antecedentes históricos de conversaciones, diario, brújula, mapas, guardados y misión `prueba_plaza`; portarlos selectivamente a web. El primer fragmento representativo puede usar una parte de la secuencia tejados-foso-taller, no exige construirla completa. En H3 elegir una misión acotada que enseñe o utilice movimiento, combate, decisión, recompensa y estado persistente; las dependencias efectivas determinarán la selección.

## 23. Interfaz, cámara, sonido y presentación

### HUD tradicional, modular y configurable

Inspirado en la libertad de edición de World of Warcraft, no en copiar su estética o densidad. Información permanentemente visible por defecto; el jugador decide qué módulos mueve, escala, oculta o muestra con opacidad parcial o completa. Posición libre mediante cursor en modo edición, anclaje a bordes y adaptación a resolución, bloqueo para evitar arrastre accidental, perfiles personales y restauración de defaults. Visibilidad contextual opcional, no obligatoria. Una distribución predeterminada legible debe funcionar sin configurar nada; evitar superposiciones y recortes, y facilitar recuperar módulos ocultos. No imponer cantidad de boxes, teclas o ranuras sin revisar el control real.

Familias: salud/recursos, metales, habilidades y estados, grupo, objetivos, mapa/brújula, progresión/árbol, inventario/equipamiento, diálogo/cuaderno, votación, configuración y accesibilidad. Desarrollar componentes desde el inicio de forma modular para no reconstruir el HUD al agregar editor. En H2/H3 entregar HUD funcional representativo y prueba de personalización; ampliar opciones conforme al hito. Developer Panel separado de HUD de jugador.

### Cámara y feedback

Cámara dinámica de tercera persona, control manual prioritario, adaptación contextual moderada a velocidad, vuelo, interiores, colisiones y combate. Evitar automatismos que perjudiquen puntería, elección de anclajes o maniobras. Lock-on opcional si se valida; cámara no debe impedir libertad de movimiento. Comprobar oclusión, mareo, transiciones, retorno de orientación, ataques fuera de cámara y saltos de FOV.

Feedback multisensorial sincronizado con estados reales: reacción corporal, VFX, sonido, cámara y UI según necesidad. Diferenciar bloqueo de impacto, poder fallido de daño confirmado, intensidad de golpe, superficie y velocidad de aterrizaje, fuerza alomántica, destrucción y agotamiento de reserva. En saturación, priorizar peligro inminente, propio estado/acción y compañeros en peligro, oportunidades enemigas, recursos y ambiente decorativo. Mostrar información crítica mediante más de un canal cuando sea útil.

### Audio y música

Sonido espacial, funcional y ambiental, familias reutilizables por material, superficie y evento; pasos, ropa, impactos, armas, fracturas, escombros, viento/bruma, NPC, UI, diálogo y amenazas fuera de campo. Identidad sonora propia para ocho metales (tensión/repulsión de acero, resonancia/atracción de hierro, peso de peltre, claridad sensorial de estaño, tensión de cinc, amortiguación de latón, ocultación de cobre y pulsos de bronce son referencias creativas, no presets definitivos). Priorizar legibilidad y no confundir señales aliadas con peligros.

Música adaptativa: exploración, alerta/tensión, combate, jefe, resolución y acontecimientos narrativos; transiciones graduales, familias musicales y capas reutilizables, composiciones particulares cuando estén justificadas. Registrar licencias y fuentes. Fabri coordina sonido de acciones/movimiento; Gabi música/ambiente; Lucho eventos y funcionamiento. No crear música específica para cada escenario como requisito temprano.

### Accesibilidad y aceptación

Diseñar desde el comienzo para reasignación de controles, sensibilidad, tamaño/opacidad del HUD, opciones de cámara, vibración, destellos, intensidad VFX, subtítulos, volúmenes separados y señales alternativas al color. Implementar progresivamente; no eliminar dificultad legítima del combate. Evaluar M1 feedback básico, M2 estados y eventos, M3 integración y M4 usabilidad, claridad, sensación de control y compatibilidad cooperativa. El modo completo es obligatorio para la aceptación visual/sonora final del hito.

# E. Planificación y control

## 24. Roadmap H0–H6

### 24.1. Modelo de planificación

Roadmap por resultados y criterios de aceptación, sin fechas artificiales. Las estimaciones temporales se incorporan cuando exista evidencia de capacidad real de los integrantes. La secuencia no obliga a completar íntegramente un hito antes de iniciar componentes independientes de otro; sí obliga a cumplir dependencias y gates antes de declarar un hito alcanzado.

Jerarquía: producto → hito → épica (familia de resultados) → funcionalidad → tareas L/F/G → integración de equipo. No crear ramas por épica/hito ni modificar numeración; las agrupaciones pueden registrarse como referencias en las tareas o registros existentes. El backlog específico lo propone Claude después de auditar y lo aprueban los tres. Las siguientes épicas, candidatos y criterios son un plan ejecutable de referencia, no tickets asignados ni estimaciones verificadas.

### 24.2. Vista maestra

| Hito | Resultado | Dependencia de salida principal |
|---|---|---|
| H0 — Puesta en marcha | Base reproducible y sistema colaborativo operativo. | Inventario, auditoría y backlog aprobado. |
| H1 — Fundamentos jugables | Personaje, movimiento, físicas y zona de referencia. | Contratos críticos M2 e integración representativa. |
| H2 — Combate PvE representativo | Encuentro desafiante con poderes, enemigos y entorno. | Fundamentos necesarios de H1; encuentro validado a calidad del hito. |
| H3 — Vertical Slice cooperativo | Experiencia pequeña y completa de Mistvorn. | Combate de referencia y red funcional; misión, arte y persistencia representativos. |
| H4 — Metales principales | Profundidad y calidad del alcance activo de ocho metales. | Familias validadas, balance, diversidad de builds y cooperación. |
| H5 — Expansión | Más mundo, personajes, encuentros, progresión y campaña. | Referencias consolidadas y alcance de contenido aprobado. |
| H6 — Consolidación de versión | Versión estable dentro de su alcance. | Aceptación integrada, rendimiento y defectos críticos resueltos. |

Horizonte separado: Atium, feruquimia, segunda etapa de alomancia y PvP. No son H7 obligatorio. Reactivación mediante decisión del equipo.

```mermaid
flowchart TD
    H0[H0 Base y backlog] --> H1[H1 Fundamentos]
    H1 --> H2[H2 Combate PvE]
    H1 --> NET[Pruebas de red y destrucción compartida]
    H2 --> H3[H3 Vertical Slice cooperativo]
    NET --> H3
    H2 --> H4[H4 Ocho metales: alcance activo]
    H3 --> H4
    H3 --> H5[H5 Expansión de contenido]
    H4 --> H5
    H5 --> H6[H6 Consolidación de versión]
```

Las flechas representan requisitos para cerrar resultados dependientes, no bloqueo de toda exploración futura. Los primeros poderes de H4 se trabajan desde H1/H2; pruebas de red desde H1; conceptos de H5 desde que haya información suficiente. H6 incluye optimización y pruebas que comienzan desde H0. No esperar a H6 para arreglar problemas críticos.

### 24.3. H0 — Puesta en marcha y diagnóstico

**Propósito:** evitar que el equipo comience a producir basándose en documentos obsoletos o versiones incompatibles.

| Frente/épica | Trabajo | Responsable de referencia |
|---|---|---|
| Base reproducible | Ejecutar web actual, registrar versión/commit, entorno, comandos, salas y defectos de partida. | Lucho, equipo |
| Auditoría de reutilización | Inventariar código, recursos web, worktree Godot, herramientas, licencias y dependencias; preservar documentación vigente. | Los tres |
| L1–L2 | Limpieza de Godot/recursos no usados, estructura web a raíz, CLAUDE.md, worktree, gitignore/gitattributes según Sistema de Trabajo. | Lucho (o reasignación acordada) |
| L3–L4 | Skill `tarea`, registro de 54 habilidades, mapeo de IDs/gestos, alcance activo/pausado. | Lucho con aportes F/G |
| L5 | Propuesta de backlog inicial priorizada por resultados, dependencia y evidencia. | Agente; aprobación de los tres |

**Precaución:** respetar L1–L5 y la fase 0 sin otras ramas abiertas. La auditoría y preparación de Fabri/Gabi pueden ser de solo lectura. Antes de L1 verificar que `godot` está disponible y que los recursos/documentos útiles, incluyendo esta planificación y fuentes narrativas, no se pierdan; definir conservación de herramientas Blender. No borrar activos por ausencia de referencia textual sin comprobar usos dinámicos y regeneración. No reescribir historial. No asumir que L1–L5 siguen pendientes si una auditoría posterior demuestra que ya se ejecutaron.

**Salida H0:** ejecución reproducible, chequeos existentes conocidos y línea base registrada; Sistema de Trabajo implementado y probado; inventario de recursos y estado de habilidades con discrepancias identificadas; backlog inicial aprobado; bloqueos que comprometen H1 documentados con acción. Acordar el prefijo de integración y la resolución de partes reutilizadas/no aplicables. Iniciar fase operativa 1 conforme al documento original. No requerir todos los recursos migrados.

### 24.4. H1 — Fundamentos jugables

**Propósito:** estabilizar el conjunto de acuerdos que condicionará gran parte del trabajo posterior.

| Épica | Lucho | Fabri | Gabi | Dependencia crítica/resultado |
|---|---|---|---|---|
| Herramientas de desarrollo | Perfil funcional y métricas | Perfil corporal/inspección | Perfil artístico | Panel mínimo con misma simulación y modo completo. |
| Fundamentos físicos | Escala, collider, masas, impulsos, contactos y anclajes | Restricciones corporales, apoyos y respuesta | Geometrías, materiales y objetos de referencia | C2/C3/C5 estables para la muestra. |
| Personaje de referencia | Integrar controlador y volúmenes | Rig, clips, procedural, IK y recuperación | Malla, deformación, prenda y socket/objeto representativo | Compatibilidad verificada sobre personaje real, no solo monigote. |
| Traversal | Movimiento, salto, dash, fuerzas y vuelo base | Transiciones, parkour y aterrizajes | Referencias arquitectónicas | Recorrido representativo reproducible. |
| Entorno reactivo | Colisiones, objetos y destrucción | Layout, rutas y prueba de contacto | Kit de edificio y estados visuales | Zona funcional y prueba de modificación espacial. |
| Viabilidad de red | Experimento de 2 clientes y autoridad; medir hasta 4 | Verificar movimiento observado y respuesta | Verificar objetos y destrucción observada | Riesgos identificados; no exigir campaña en red. |

**Orden crítico:** contrato dimensional preliminar → personaje/rig y muestra física → colisiones/recorrido → anclajes e interacción → contratos consolidados tras prueba. Panel temprano para reducir costo de trabajo; no esperar editor completo. Comparar WebGPU obligatorio y fallback funcional (15, 27). Gabi puede producir materiales y conceptos, Fabri clips genéricos y Lucho mecánicas compatibles mientras se estabiliza el personaje.

**Salida H1:** personaje representativo integrado que recorre una zona con tierra, altura, agarres, anclajes y contacto coherentes; pruebas de fuerzas, movimiento, parkour/vuelo y destrucción representativa; contratos críticos M2 con evidencia; al menos una prueba de ropa/accesorio compatible y conmutación de perfiles; incertidumbres de red y plataforma registradas con propuesta de mitigación. No exige toda la biblioteca, todos los metales ni ciudad completa.

### 24.5. H2 — Combate PvE representativo

**Propósito:** demostrar que los pilares centrales funcionan juntos antes de ampliar habilidades y enemigos.

| Épica | Resultado mínimo de referencia | Coordinación |
|---|---|---|
| Combate base | Ataque, defensa/esquiva, impactos, daño/estados, recuperación, ventana de respuesta y control del personaje. | Lucho + Fabri; Gabi feedback. |
| Alomancia representativa | Empuje, tirón, moneda y muestra de potenciación, información/control/protección según alcance auditado. | L/F/G por habilidad. |
| IA y enemigos | Soldado u otro directo; pesado y alomántico a distancia según recursos; patrones y encuentro mixto. | Lucho IA, Fabri acciones, Gabi modelos/señales. |
| Combate en entorno | Ruta vertical, cobertura, anclaje, proyectil y destrucción que cambie una decisión. | Los tres. |
| Presentación | HUD tradicional funcional modular, cámara, avisos, sonido y VFX representativos. | Fabri UX/feel, Lucho funcional, Gabi visual. |
| Progresión mínima | Configuraciones de prueba diferentes y recursos limitados; comprobar que habilidad compensa diferencias. | Lucho; balance conjunto. |
| Red en paralelo | Dos o más participantes sincronizan un combate de prueba; evaluar divergencias y latencia. | Lucho; equipo. |

**Prueba de salida:** encuentro PvE reproducible con enemigo(s) funcionales, posibilidad de combatir en tierra y usar movimiento vertical/entorno, señales coherentes, esquivas/contraataques, más de una estrategia viable y calidad M4 del encuentro para este hito. Comparar jugador familiarizado con las mecánicas frente a configuración más poderosa; no fijar diferencia de niveles arbitraria antes de medir. Establecer lista de defectos y riesgos de red; corregir fallos estructurales antes de producción masiva. La muestra de H2 no obliga a completar todos los metales ni la red definitiva.

### 24.6. H3 — Vertical Slice cooperativo

**Propósito:** demostrar una pequeña experiencia completa que represente al producto, no solo una arena técnica. Reutilizar zona urbana de H1/H2. Candidato narrativo: fragmento de tejados, fuga/foso o misión acotada relacionada con el taller de Clubs, escogido por el equipo conforme a recursos reales. No obligar a construir todo el Acto 1 para este hito.

| Frente | Criterio de aceptación |
|---|---|
| Entrada y objetivo | Iniciar sesión/partida, recibir objetivo, conocerlo por UI/narrativa y acceder a zona. |
| Movimiento y espacio | Sección de ciudad coherente con rutas a diferentes alturas, parkour, vuelo, interiores relevantes y anclajes. |
| Combate y entorno | Encuentro representativo desafiante con patrones, interacción física/destrucción, alternativas de aproximación y reacciones enemigas. |
| Personajes y arte | Modelos/ropa de referencia, deformaciones aceptables, atmósfera pictórica de realismo oscuro y feedback legible. |
| Cooperación | Participantes pueden actuar, desplazarse y combatir con efectos compartidos; verificar incorporación y salida según diseño mínimo, objetivos y estados. |
| Progresión y narrativa | Diferentes configuraciones, decisión simple con consecuencia, recompensa y persistencia representativa. |
| Presentación | HUD tradicional configurable en una muestra, cámara funcional, audio y señales de poderes/amenazas. |
| Cierre | Terminar o reintentar sin bloqueo narrativo, con estado y recompensa coherentes. |

**Salida H3:** misión desde entrada hasta resultado y retorno/continuación, jugable individualmente y en grupo dentro del objetivo de 1–4 jugadores. Probar 2 y 4 clientes cuando corresponda, con casos de red realistas. El equipo juega y aprueba calidad objetivo del slice; medir modo completo bajo carga representativa. Si no se alcanza la meta de cuatro jugadores, no ocultarlo: registrar impedimento, resolverlo o someter reducción temporal de alcance a aprobación expresa. No declarar H3 completo por mera conexión de clientes. La calidad del slice se convierte en referencia para H4/H5, no en obligación de pulir toda la campaña.

### 24.7. H4 — Consolidación de la alomancia principal

**Propósito:** pulir y profundizar los ocho metales principales y el movimiento relacionado antes de ampliar sistemas de magia. No tratar H4 como conteo de habilidades migradas.

| Frente | Resultado |
|---|---|
| Lucho | Comportamientos y estados robustos, interacciones, contramedidas de IA, balance, progresión, cooperación y recursos. |
| Fabri | Gestos específicos/reutilizados, abundancia de parkour/vuelo/locomoción, combate aéreo, reacciones y transiciones detalladas. |
| Gabi | Identidad visual de los ocho metales, VFX parametrizados, materiales, shaders, sets y presentación. |
| Equipo | Diferentes builds, encuentros, jefes de mayor agresividad según alcance, matrices de interacción y Game Feel en cooperativo. |

**Salida H4:** lista explícita del alcance activo aprobada; cada familia activa tiene referencia jugable validada y las habilidades comprometidas alcanzan aceptación integrada del hito; pruebas de interacción y especializaciones; sin deuda crítica de fundamento que impida expandir. No contar Atium/feruquimia/segunda etapa como pendientes que bloqueen H4. Las habilidades no seleccionadas quedan registradas con motivo y fase de revisión. Curación/apoyo concretos y estadísticas se definen por valor dentro del alcance aprobado, no por obligación de una trinidad de roles.

### 24.8. H5 — Expansión de contenido

**Propósito:** convertir referencias consolidadas en familias de contenido, aprovechando reutilización. Determinar un alcance de versión antes de producción masiva; no comprometer automáticamente doce tramos narrativos o todas las zonas existentes.

| Épica | Precondición | Producción |
|---|---|---|
| Distritos e interiores | Kit, colisiones, destrucción, traversal y arte de referencia estables. | Conversión incremental de zonas existentes, rutas y encuentros. |
| Personajes/equipamiento | Rig y prendas de referencia compatibles. | NPC, familias de enemigos, ropas, armas, sets. |
| Enemigos/jefes | Patrones, IA, señales y combate de referencia. | Nuevos arquetipos, élites, jefes, encuentros mixtos. |
| Campaña | Objetivos y consecuencias del slice validados. | Tramos y secundarias comprometidos, diálogos, rutas, decisiones y recompensas. |
| Progresión | Familias de poderes y curva representativa. | Especialización, equipamiento y recompensas. |
| Presentación | Art Bible y lenguaje audiovisual consolidados. | Ambiente, música, secuencias y personalización ampliada. |

**Salida H5:** alcance de contenido de la versión integrado; cada experiencia comprometida reproducible; contratos reutilizados y variantes aceptadas; rutas principales conservan continuidad ante decisiones/destrucción; pruebas de rendimiento con volumen representativo. Conceptos, narrativa y recursos independientes pueden anticiparse a H4, pero no comprometer contenidos dependientes de un contrato inestable. No reactivar sistemas pausados sin aprobación.

### 24.9. H6 — Consolidación de versión

**Propósito:** cerrar alcance aprobado, no agregar sistemas nuevos. Correcciones de regresiones, balance, variedad corporal, coherencia artística, UX, audio, red, guardados, accesibilidad, rendimiento y presentación. Revisar deuda crítica y alta del hito; cualquier excepción residual debe ser explícita, con riesgo y aceptación. Probar versión desde arranque, sesión, misión, derrota, reintento, recompensa, salida y reingreso cuando corresponda. Verificar ausencia de bloqueos de progresión y fallos graves de estado compartido. Revalidar configuraciones admitidas y mostrar requisitos reales. No confundir consolidación de una versión con lanzamiento público, campaña completa o permiso de distribución de propiedad intelectual.

### 24.10. Paralelismo y camino de riesgo

| Frente | H0 | H1 | H2 | H3 | H4 | H5–H6 |
|---|---|---|---|---|---|---|
| Físicas y lógica | Auditoría | Contratos | Combate | Integración | Profundidad | Escala/refine |
| Cuerpo y animación | Inventario | Referencia | Acciones | Slice | Variantes amplias | Familias/refine |
| Arte/entorno | Inventario | Referencias | Feedback | Zona de calidad | Identidad metales | Producción y polish |
| IA | Inventario | Exploración | Arquetipos | Encuentro | Contramedidas/jefes | Diversidad |
| Red | Viabilidad plan | Experimento | Combate sincronizado | Coop validado | Escala/interacciones | Estabilidad |
| Narrativa/UI/audio | Diseño | Prototipos | HUD/feedback | Misión representativa | Refinamiento | Campaña/presentación |

El camino de riesgo inicial es: base reproducible → contratos físicos/corporales/espaciales → movimiento y entorno representativos → combate/IA/poderes → red y destrucción compartida → slice → escala de contenido. Detectar temprano los fundamentos que pueden invalidar más recursos. Un bloqueo de red no impide validar arte o movimiento local; sí impide declarar experiencia cooperativa completa. Un problema de rig no impide diseño de misión o materiales ambientales; sí bloquea producción masiva de prendas incompatibles.

## 25. Prioridades, distribución de tareas y trabajo simultáneo (delegado)

### 25.1. Prioridades operativas

Mantener prioridades oficiales alta/media/baja y elección final de cada integrante conforme al Sistema de Trabajo. Claude ordenará recomendaciones usando criterios cualitativos verificables, sin asignar puntuaciones arbitrarias ni sustituir al equipo.

| Prioridad | Criterio |
|---|---|
| Alta | Bloquea un criterio de salida, otro frente, un contrato crítico; corrige regresión grave, riesgo de pérdida o estado incorrecto. |
| Media | Aporta al hito, mejora funcionalidad o consolida familia sin bloquear inmediatamente. |
| Baja | Mejora complementaria, refinamiento no crítico o preparación futura aprobada. |

Orden de selección entre tareas elegibles: (1) restaurar integración rota o corregir defecto que impida jugar/pruebas; (2) desbloquear dependencia crítica de un compañero; (3) completar criterio del hito en curso; (4) cerrar integración pendiente con alto valor; (5) consolidar fundamento reutilizable/mitigar riesgo temprano; (6) alternativa independiente del hito o siguiente hito aprobado; (7) refinamientos y deuda de menor impacto. Si un refinamiento es necesario para Game Feel o legibilidad del hito, no relegarlo automáticamente por ser visual o corporal. Dentro de igualdad, favorecer menor costo total, menor riesgo y resultado verificable pronto. Respetar ventanas de disponibilidad y especialidad; mantener equilibrio de carga.

### 25.2. WIP y tareas alternativas

Objetivo operativo inicial: una tarea principal activa por integrante (tres frentes principales en total), con una o dos alternativas listas por persona cuando una dependencia o aprobación real impida continuar. No equivale a límite absoluto de archivos ni a prohibir pequeñas consultas o colaboración. Una integración conjunta puede desplazar temporalmente un frente. Evitar abrir numerosas ramas/tareas y acumular M3 sin aceptación. Si una tarea crece, dividir por resultado comprobable, no por archivo ni por prompt.

| Caso | Respuesta del agente |
|---|---|
| D0 disponible | Recomendar según prioridad. |
| D1 | Proponer placeholder explícito y prueba de compatibilidad. |
| D2 | Verificar contrato; coordinar definición mínima antes de producción. |
| D3 no resuelta | Registrar bloqueo y desencadenante; ofrecer alternativa. |
| Se desbloquea prioridad original | Revisar costo de interrumpir alternativa; terminar paso útil si está cerca del cierre. |
| Tarea ajena necesaria | Crear/enlazar para su dueño mediante `crear para`, sin editar su trabajo unilateralmente. |
| Trabajo fuera de alcance | No comenzar; registrar propuesta y pedir decisión si corresponde. |

No añadir estados oficiales `en progreso` o `bloqueada`: el estado oficial individual continúa `no hecho`/`hecho`. El bloqueo, frente activo y próxima acción pueden anotarse como contexto operativo. Cada tarea tendrá alcance pequeño, salida observable, dependencia, referencia al hito, propietario, método de prueba y criterio de aceptación. Registrar en el cuerpo de la tarea; añadir campos de frontmatter solo si se coordina con la skill y no se rompe compatibilidad.

### 25.3. Respuesta mínima a `qué sigo`

1. Hito actual y resultado que todavía falta.
2. Tarea principal recomendada (ID real, razón, dependencia, criterio de aceptación y consumidores).
3. Una o dos alternativas elegibles, indicando qué desbloquean.
4. Integraciones, avisos o decisiones pendientes que afecten a la persona.
5. Restricciones: no tocar sistemas pausados, no invadir ramas ni iniciar una tarea si el árbol local está sucio.

La recomendación no debe ser una lista genérica de deseos. Consultar rama, tareas, contratos y evidencia real. No inventar IDs ni marcar completada una tarea a partir del texto del roadmap. Si no existe una tarea adecuada, proponerla y enlazarla según el flujo vigente.

## 26. Integración, playtesting y validación del equipo (delegado)

### 26.1. Integración continua y aceptación

Mantener exactamente el mecanismo operativo del Sistema de Trabajo: rama por tarea desde `develop`, pull, frenar ante cambios locales sin commit, prueba manual del dueño, autorización antes del push, `npm run check` completo antes del merge, integración directa sin PR/Action y borrado de rama, notificaciones y estados. Si al resolver conflictos cambia el resultado, volver a probar. No declarar merge o aprobación sin verificar. El plan no altera el flujo de Git ni impone CI remoto.

Integrar componentes parciales compatibles con el contrato; no esperar a terminar todos los componentes para detectar incompatibilidades. La tarea individual puede estar `hecho` y la funcionalidad en M1/M2/M3. Las tareas de integración mantienen `sin hacer` → `hecho` (mergeada) → `testeado` (los tres la jugaron y aprobaron). Una aceptación individual no sustituye `testeado` de equipo. El prefijo E sigue siendo propuesta pendiente de confirmación en el documento original.

| Momento | Prueba | Evidencia |
|---|---|---|
| Durante desarrollo | Chequeo específico, prueba aislada, sala existente. | Comando, caso, resultado. |
| Antes de cerrar tarea | Prueba manual del dueño y criterios propios. | Aprobación explícita, límites. |
| Antes de merge | Chequeos de lo implementado y de lo que afecta (`npm run check -- <nombres>`); el completo en integraciones y cierre de hito (regla 15 del Sistema de Trabajo). | Resultado real y fallo si existe. |
| Integración parcial | Contratos, placeholder, eventos y consumidores. | Casos positivos, negativos y pendientes. |
| Integración final | Playtest por los tres de las funcionalidades que lo requieren. | Resultado compartido y defectos. |
| Salida de hito | Escenario representativo en modo completo, red según alcance. | Aceptación del hito, mediciones y excepciones. |

Para habilidades, disparar tarea de integración al quedar resueltas las partes L/F/G de acuerdo con la regla coordinada de 13. Validaciones parciales no reemplazan la sesión final. Usar salas de Fabri permanentes (`?sala=`) y escenarios existentes; crear una sala temporal solo si es necesario, borrarla según el flujo; preservar un laboratorio permanente solo por utilidad repetida y aprobación correspondiente.

### 26.2. Protocolo de playtesting

Preparación asincrónica: coordinador publica commit/build, entorno, perfil gráfico, configuración, objetivo de prueba, comandos/recorrido, controles, recursos y casos concretos. Los participantes prueban de forma individual cuando sea posible. En sesión conjunta, resolver primero bloqueos que impidan evaluar; una persona comparte pantalla y registra, el resto prueba y decide. En cooperación, cada participante observa su cliente. Cerrar con resultado explícito (aprobado, condicionado, necesita corrección o descartado), tareas relacionadas y dueño de próximos pasos. No imponer horario semanal fijo: convocar cuando exista integración lista o decisión que lo requiera; agrupar pruebas si no retrasa un bloqueo.

Casos representativos: movimiento continuo y cambios de estado; ataque, fallo, defensa, interrupción; poder y agotamiento/cancelación; destrucción que altera recorrido; interacción de dos poderes; IA con pérdida de objetivo; ropa durante vuelo/impacto; señal de peligro desde fuera de cámara; distintas builds; jefe con presión sostenida; conexión, desconexión y estado compartido; misión con consecuencia y reintento. Aplicar solo casos afectados. Contrastar modo funcional y completo; medir rendimiento completo.

Clasificación operativa de hallazgos (no estados nuevos): bloqueante (impide continuar/jugar/estado consistente), mayor (afecta objetivo, control o aceptación), menor (defecto acotado), refinamiento (mejora sin incumplimiento). No aceptar M4 con bloqueantes/mayores que incumplan criterios; registrar y resolver o ajustar explícitamente alcance por gobernanza. Reabrir madurez y prueba afectada ante regresión. Conservar un caso mínimo reproducible de defectos relevantes para evitar recurrencia.

## 27. Calidad, optimización y rendimiento (delegado)

### 27.1. Calidad multidimensional

Calidad no es solo FPS ni número de assets. Evaluar función, control, consistencia física, legibilidad, dificultad, variedad corporal, estética, sonido/UI, accesibilidad, continuidad narrativa, cooperación y rendimiento. La calidad objetivo se define para cada hito. Un prototipo debe demostrar valor; un sistema M2 debe sostener producción; M4 necesita experiencia validada. No confundir modo visual simplificado con calidad del producto.

### 27.2. Presupuesto inicial y calibración

`migracion-web.md` §4 documenta los siguientes objetivos históricos. Se usarán como hipótesis iniciales, no como resultados actuales ni requisitos finales aprobados de hardware. H0 mide línea base; H1 calibra con personaje real, destrucción y zona; H2/H3 vuelve a medir con IA, efectos y red. Modificar objetivos solo con evidencia y aprobación si compromete alcance/plataformas.

| Indicador | Referencia histórica | Evaluación operativa |
|---|---|---|
| FPS | 60 en calidad baja (GPU integrada de notebook), 60 en alta (PC de Lucho). | Identificar equipo exacto, resolución y calidad; tiempos de frame además de promedio. 60 FPS ≈ 16,7 ms/frame. |
| Draw calls | Menos de 200 en ciudad. | Medir por escenario/carga, distinguir escena de referencia y mundo extendido. |
| Materiales | Menos de 64 distintos en ciudad. | Medir reutilización y costo real de shaders. |
| Física GPU despierta | Menos de 4 ms/frame. | Tiempo de cálculo, transferencia de poses, activación y picos. |
| Personajes | Hasta 20 animados cerca; actualizar cada 2–4 cuadros entre 20–60 m; lejos sin animar. | Validar con modelos reales y combate; simplificar visual sin alterar lógica necesaria. |
| Sombras | Sol, actualizadas cada 1–3 cuadros según calidad. | Reevaluar coherencia de dirección oscura, costo de interiores/luces y claridad. |
| Carga inicial | Menos de 30 MB; personajes bajo demanda. | Medir bytes de primera carga, caché fría y tiempos hasta control. |
| Estructuras activas | 6–10 casas despiertas en propuesta histórica. | Medir capacidad y política de activación; nunca desaparecer consecuencias tácticas por calidad. |

Agregar tiempos de frame CPU/GPU (mediana y percentil 95 o equivalente si la herramienta lo permite), picos superiores a 30 ms (`gaps` histórico), memoria, tiempos de carga, estabilidad prolongada, costo de IA, número de entidades, latencia/divergencias y tráfico de red. No inventar umbrales para métricas no medidas. Registrar hardware, navegador, versión, resolución, configuración, cantidad de jugadores/entidades, escenario, duración y commit. Comparar siempre condiciones equivalentes; repetir mediciones para evitar tomar un pico aislado como tendencia. Los dispositivos mínimos y nivel gráfico admitido quedan por decidir con evidencia.

### 27.3. Escenarios estándar de medición

| Perfil de prueba | Carga |
|---|---|
| Base | Inicio, recorrido solo, zona de referencia, cámara estable y movimiento. |
| Traversal | Carrera, parkour, vuelo, giro rápido y carga de zona. |
| Combate | Enemigos, poderes, animaciones, impactos, HUD, audio y VFX. |
| Destrucción | Activación de estructuras, fragmentación, colisiones y escombros; repetir en ruta modificada. |
| Cooperativo | 2–4 participantes, IA, acciones simultáneas, destrucción y sincronización. |
| Larga sesión | Transitar zonas, reutilizar objetos/efectos, comprobar memoria, estabilidad y estado persistente. |

Aprovechar `gaps`, `perf`, chequeos Playwright, `anim-check`, `move-check`, `metal-check`, `coin-check`, `steel-check`, `pieces-check`, `senses-check`, `city-check`, `wall-check`, `kredik-check` y demás herramientas existentes según auditoría. No asumir comandos o suites sin comprobar `package.json` y raíz efectiva tras reorganización. `npm run check` obligatorio según Sistema de Trabajo. No eliminar un chequeo para conseguir aprobación; actualizarlo si cambia un contrato legítimamente.

### 27.4. Optimización productiva

Primero medir, luego identificar cuello de botella, comparar alternativas, modificar, volver a medir y probar experiencia. Priorizar instancias/fusiones, LOD, culling, carga bajo demanda, reutilización de materiales, actualización escalonada de elementos secundarios, límites de partículas y consolidación de escombros según evidencia. Evitar optimizar prematuramente detalles que no afectan el hito; sí corregir temprano límites estructurales. Mantener separación entre simulación relevante y detalle cosmético. Cualquier simplificación que cambie alcance de ataque, hitbox, disponibilidad de anclaje, ruta, destrucción o resultado compartido es un cambio funcional que exige revisión.

**Decisión de plataforma:** ante el fallback histórico sin WebGPU, medir dispositivos reales y comprobar si un fallback de menor costo conserva estado y consecuencias tácticas. Si no es viable, proponer WebGPU como requisito explícito y someter alcance de compatibilidad a decisión del equipo. No prometer física equivalente ni declarar hardware compatible sin prueba. En modo de desarrollo simplificado mantener simulación necesaria para la prueba.

**Decidido (2026-12-07, equipo; comunicado por Fabri):** el juego **exige WebGPU**. No se desarrolla un fallback funcional sin él.

## 28. Incorporación del multijugador (delegado)

El PvE cooperativo es núcleo, no una extensión posterior. El plan W que dejaba red al final y el plan Godot de PvP primero son antecedentes incompatibles con la prioridad actual; no se adoptan como roadmap. La historia histórica plantea 1–4 desde el principio y libertad de movimiento. Se toma 1–4 como objetivo de validación de la experiencia, con escalado incremental de pruebas y evidencia. No diseñar un MMO ni implementar PvP anticipadamente.

### 28.1. Incorporación por hitos

| Momento | Prueba mínima | Decisión |
|---|---|---|
| H0 | Auditar código/red histórica y capacidad de entorno web; listar estados compartidos. | Propuesta técnica acotada, sin trasladar ENet/Godot literalmente. |
| H1 | Dos clientes locales, movimiento observado, objeto/estado sencillo compartido; ensayo de destrucción y costo de sincronización; medir expansión a cuatro. | Validar viabilidad y riesgos antes de escalar sistemas. |
| H2 | Combate sincronizado: acciones, daño, estados, reservas, IA, proyectiles, interacciones y destrucción representativa. | Consolidar contratos de autoridad y percepción; verificar redes distintas/latencia. |
| H3 | Sesión cooperativa de principio a fin; probar 1/2/4, misión, decisiones, recompensa, derrota/reintento, persistencia y reingreso representativo. | Aceptación cooperativa del slice. |
| H4–H6 | Interacciones complejas, múltiples enemigos, separación de jugadores, carga, reconexión, consistencia y balance. | Robustez de la versión y pruebas de regresión. |

### 28.2. Contratos de autoridad y estado compartido

Recomendación operativa: una autoridad de simulación para resultados funcionales, sea anfitrión con autoridad o servidor dedicado según experimento web; clientes representan estado y acciones de manera coherente. La elección de transporte, hosting, topología, predicción/interpolación y reconciliación se decide con evidencia, no por este documento. Evitar múltiples autoridades sobre daño, recompensas, objetos o destrucción. Identificar qué estado es compartido, individual, local/cosmético y persistente.

| Dominio | Invariante a validar |
|---|---|
| Movimiento | Posición/estado suficientemente coherentes; correcciones no arruinan control y parkour. |
| Poderes y combate | Activación, consumo, cancelación, impacto y resultado no divergen ni se aplican dos veces; telegraphs muestran peligro real. |
| IA | Enemigos tienen estado, objetivos y consecuencias compartidos; no decidir independientemente resultados contradictorios. |
| Objetos y destrucción | Posición funcional, rotura, rutas, anclajes y colisiones coherentes. Escombros puramente visuales pueden diferir si no cambian gameplay. |
| Narrativa | Estado de misión y decisiones del líder/grupo consistentes; no perder objetivo por reconexión. |
| Progresión/equipo | Identidad y recursos por jugador, recompensas sin duplicación por reintento o reconexión; persistencia acordada. |
| Presentación | HUD/ajustes/perfiles personales no modifican simulación de los demás. |

Destrucción GPU merece experimento propio: no asumir determinismo entre dispositivos ni replicar cada fragmento sin medir tráfico. Comparar sincronizar consecuencias funcionales (estructura dañada, colisión, anclajes y objetos relevantes) y representación local controlada, con autoridad para interacciones físicas que afecten resultados. Si se necesita posición de cuerpos precisos para parkour o poderes, probar sincronización y latencia de esos cuerpos, no reducirlos a escombros decorativos. Mantener las garantías de 15 y 20.

### 28.3. Sesión, decisiones y persistencia

Referencia histórica: anfitrión/líder, 1–4 jugadores, posibilidad de incorporarse, guardado del anfitrión, libertad de movimiento, XP compartida, objetos por quien recoge, aliado de grupo, reanimación y reinicio en Clubs si todos caen. No adoptar automáticamente todas estas reglas ni migrar API Godot. Conservar historia compartida con líder y consulta/votación relevante (22); perfil de progreso individual y estado del mundo diferenciados. H1/H2 deben decidir el mínimo de sesión y autoridad; H3 validar qué ocurre al entrar tarde, salir, reingresar, perder conexión, caer un compañero, morir todos, cambiar líder y terminar una misión. No prometer migración de host automática. Si el diseño de H3 conserva terminación de partida al salir el anfitrión, comunicar y guardar coherentemente; si se cambia, validar alcance y complejidad.

El objetivo es jugar con compañeros, no impedir que cada uno explore o se especialice. No requerir una clase concreta. Ajustar encuentros por cantidad, composición, comportamiento, patrones, recursos y estadísticas; probar grupos heterogéneos y homogéneos. Casos de red: local, distintas redes cuando sea posible, latencia/jitter/pérdida controlada si las herramientas lo permiten, acciones simultáneas, duplicación/reordenamiento, reconexión y salida del host. Registrar condiciones y resultados sin inventar umbral de latencia aceptable. La seguridad funcional (validación de acciones y recompensas) se diseña desde las primeras pruebas; PvP competitivo y anticheat exhaustivo permanecen fuera del alcance.

# F. Consolidación

## 29. Migración y aprovechamiento de recursos existentes (delegado)

### 29.1. Principio de migración

Godot congelado, web como producto activo. Migrar resultados útiles, no trasladar código mecánicamente ni reactivar el antiguo backlog. La versión web ya documenta Three.js/WebGL, Vite, chequeos Playwright, simulación GPU de destrucción y geometría procedural. No decidir nueva arquitectura sin evidencia y aprobación estructural. La auditoría se realiza por familias, consultando archivos efectivos, uso y pruebas; conservar el origen y fuente editable de recursos relevantes. No mergear `godot` en `develop`.

### 29.2. Inventario histórico orientativo

| Recurso | Antecedente documentado | Primera acción |
|---|---|---|
| Movimiento y monigote | W12b–W15, IK, controlador cinemático, dash, agarre, natación y deslizamiento; salas de práctica posteriores. | Reproducir casos actuales, comprobar compatibilidad con malla. |
| Alomancia | W16–W20: ocho metales/reservas, monedas, acero/hierro, peltre y sentidos básicos de estaño/cobre/bronce; Atium pausado. | Comparar ID y comportamiento con inventario activo; no asumir cinc/latón completos. |
| Interacciones | Puertas/rejas/carros/piezas; W19 indica ausencia de choque del jugador con cuerpos despiertos. | Probar colisión, destrucción y continuidad. |
| Ciudad | W21–W22 kit procedural, unas 1.900 casas, 65 piezas y LOD; casas sin colisión. | Consolidar familia en sección de referencia antes de extender. |
| Plaza y murallas | W23–W24 plaza, fuente, puestos, torres, puentes. | Comprobar traversal, anclajes y colisiones. |
| Kredik Shaw | W25a/b exterior, rampa, salón del trono y galería; nueve niveles pendientes; escalera convertida a rampa por problema de controlador. | Preservar especificación arquitectónica, no priorizar construcción masiva. |
| Mercado y foso | W26 mercado y foso; sin obreros/guardias; empalizada sin colisión. | Verificar objetos, narrativa, IA y rutas. |
| Taller de Clubs | W27a sótano accesible; sin trampilla/armario funcional y piso alto transitable. | Evaluar para slice según dependencia. |
| Venture y aldea sur | W27b planta baja, patio y unas 90 casas sin colisión; faltan interiores/población. | Reutilización progresiva según hitos. |
| Modelos/rigs | `PERSONAJES.md`, Meshy/Mixamo, modelos y biblioteca histórica; Sistema de Trabajo menciona 51 personajes Rigify en commits no migrados. | Inspeccionar malla/rig/licencia y seleccionar referencia. |
| Clips | `BIBLIOTECA_ANIMACIONES.md`, clips GLB, gestos y recortes, `bake-clips.mjs` y `clips.json`. | Mapear IDs y comprobar rig, tiempos y compatibilidad. |
| Narrativa | `HISTORIA.md`, `story.gd`, herramientas y salidas generadas; registro histórico de diálogos/cuaderno/prueba. | Recuperar datos, no certificar que funciona en web. |
| Progresión | `PLAN_PROGRESION.md`, árbol en borrador, niveles/ranuras discordantes. | Reconciliar diseño activo, fuentes y valores; prototipo en H2/H3. |
| IA/jefe | `LORD_RULER.md`, 29 poderes, señales y fases; referencias de Godot. | Reutilizar patrones y lenguaje; respetar pausas de magia. |
| Herramientas | Chequeos de web, scripts Blender, herramientas de animación y narrativa. | Conservar las útiles, adaptar a nueva raíz; validar licencias. |

Los estados W y registros de Godot describen resultados reportados en sus fechas. La auditoría actual debe revisar implementación y pruebas antes de marcar una funcionalidad en M0–M4. No usar `REGISTRO.md` ni `TAREAS.md` anteriores como backlog activo.

### 29.3. Proceso de auditoría por familia

Para cada recurso: localizar fuente y consumidor real; confirmar si está presente en web, únicamente en Godot o ausente; comprobar que puede abrirse/regenerarse; identificar compatibilidad, licencia, calidad y costo; reproducir prueba mínima; clasificar conservar, ajustar, extender, adaptar/migrar, reemplazar, retirar o postergar. Registrar motivo, dependencia, evidencia y tarea propuesta cuando proceda. Priorizar recursos que desbloquean H1/H2 antes de una migración exhaustiva. No borrar recursos de uso dinámico ni documentación de diseño sin una referencia conservada. Verificar capacidad de restauración antes de limpieza. No inventar cantidad actual de modelos, clips o habilidades operativas.

Discrepancias conocidas del Sistema de Trabajo: claves `bronze_disrupt` y `bronze_track` citadas sin existir en la tabla fuente; gestos faltantes para `brass_peace`, tres de cobre, tres de bronce y dos de atium; claves de gestos no coinciden necesariamente con `skill_id`; colisión de antiguos IDs F1–F7 con nuevos. Resolver mapeo explícito y marcar huecos, no crear poderes o tareas falsas. Registrar el inventario completo incluyendo pausados; no asignarles producción. La rama Godot tiene 13 commits no presentes en web según el acuerdo original; verificar la diferencia real antes de planear el port. Conservar clips horneados y método de regeneración previsto; si una herramienta antigua no funciona, documentar y evaluar adaptación. No asumir que todo archivo marcado como "viejo" carece de valor narrativo/artístico.

### 29.4. Licencias y preservación

Auditar procedencia y derechos de código, modelos, clips, texturas, música y referencias; conservar avisos de licencias y atribuciones exigidas. La migración documenta three-avbd MIT y advierte comprobar archivos de terceros antes de copiar. No tratar toda implementación de Small Magic, Meshy, Mixamo, ActionForge o packs como reutilizable sin revisión. Distinguir fuente editable de asset optimizado, documentar regeneración y ubicación. El uso del universo, personajes y nombres de Mistborn no implica autorización de publicación o comercialización; revisar derechos antes de cualquier distribución pública. Es un riesgo de producto pendiente, no un impedimento para auditar la producción interna. No reescribir historial Git para reducir tamaño por iniciativa del agente.

## 30. Indicadores y mejora continua (delegado)

Medir resultados con poca burocracia, no productividad personal por cantidad de commits, clips o líneas. Usar información de tareas, registros de habilidades, criterios de hitos y pruebas. No crear un tablero paralelo si el repositorio ya ofrece estos datos. Mantener estados oficiales, y registrar madurez/indicadores como información de planificación.

| Indicador | Método | Acción que informa |
|---|---|---|
| Salida de hito | Criterios cumplidos / comprometidos, con evidencia y excepciones. | Determinar qué bloquea el resultado; no promediar para declarar aprobado si falta un criterio crítico. |
| Madurez | Distribución de funcionalidades relevantes M0–M4, desconocido si sin evidencia. | Detectar producción prematura o sistemas integrados sin validación. |
| Tareas listas y bloqueadas | Tareas elegibles y dependencias D3/D2 pendientes; motivo y antigüedad cuando exista fecha fiable. | Desbloquear o recomendar alternativa. |
| Integraciones pendientes | Componentes resueltos y tarea de equipo no testeada. | Agrupar sesiones y evitar acumulación. |
| Retrabajo y deuda | Cambios I2/I3, causas y componentes reabiertos; deuda crítica/alta pendiente. | Identificar contratos débiles y desperdicio. |
| Reutilización | Referencias a recursos compartidos frente a recursos específicos, si el inventario lo permite. | Detectar duplicación, sin cuotas artificiales. |
| Calidad jugable | Resultados de playtests por control, desafío, claridad, diversidad y satisfacción; defectos reproducibles. | Mejorar mecánicas y Game Feel. |
| Rendimiento | Comparaciones de escenarios estándar con hardware/commit/configuración. | Identificar regresiones y presupuesto. |
| Cooperación | Casos de sincronización, desconexión, estado, progreso y objetivos superados. | Detectar riesgos de red y consistencia. |
| Cobertura de alcance | Habilidades activas/pausadas con estado comprobado, zonas de referencia vs visuales, contenido de versión comprometido. | Controlar crecimiento y evitar falsos avances. |

Revisión ligera después de cada integración relevante y al cierre de hito; también cuando se acumulan bloqueos o retrabajos. El equipo analiza qué funcionó, qué falló, causa probable, propuesta concreta, responsable y criterio para comprobar mejora. Ajustar orden, tamaño de tareas, WIP y método de prueba conforme a evidencia. No modificar gobernanza, alcance o contratos estructurales sin aprobación. Claude puede resumir el estado de cada frente, advertir riesgos y proponer ajustes; las métricas no sustituyen el juicio de los tres.

# Anexos operativos

## A1. Instrucciones de uso para el agente de planificación

Claude deberá usar este documento como contexto de producto y `SISTEMA_DE_TRABAJO.md` como procedimiento operativo. No ejecutar toda la planificación en una sola tarea. No generar cambios, ramas ni commits a partir de una consulta de planificación sin que corresponda al flujo aprobado. Leer siempre el contexto necesario del repositorio y el hito antes de proponer trabajo.

### Secuencia de razonamiento y ejecución

1. Identificar integrante, rama, estado de trabajo, alcance activo, hito y tarea/consulta. Si falta evidencia crítica, pedir la mínima aclaración o registrar una hipótesis explícita para trabajo reversible.
2. Leer la tarea, contratos y consumidores; buscar reutilización en web y, cuando haga falta, worktree `godot`. Verificar fuentes actuales y no adoptar el plan W ni tareas viejas.
3. Identificar propósito jugable, madurez comprobada, pasada, D0–D3, I0–I3, acuerdos estables/ajustables y consecuencias para otras disciplinas. No asignar M por apariencia de código.
4. Evaluar impacto sobre pilares, control, libertad de especialización, dificultad, entorno, arte y cooperación. Comparar conservar/ajustar/extender antes de reemplazar. No generar abstracciones anticipadas.
5. Proponer unidad de trabajo pequeña con resultado verificable y método de prueba. Si está bloqueada, proponer alternativa. Si es fuera de alcance o alto esfuerzo, pedir aprobación correspondiente. No activar sistemas pausados.
6. Ejecutar únicamente si corresponde a `empezar` y flujo vigente. Respetar trabajo ajeno y árbol sucio. Comunicar contratos/dependencias antes de modificar interfaces compartidas.
7. Probar y registrar resultados reales, limitaciones y defectos. Pedir al dueño prueba manual; no afirmar aprobación humana por test automático. Aplicar `terminar` solo con autorización y chequeos exigidos.
8. Actualizar tareas relacionadas y registro de funcionalidad tras merge; crear integración conforme a Sistema de Trabajo. Mantener documentación vigente sin duplicarla; registrar decisiones importantes en su fuente canónica.
9. Al recibir `qué sigo`, usar 25. No sustituir elección del dueño ni aprobar cambios estructurales. Si el hito no tiene suficiente definición, proponer criterios y alternativas para decisión, no generar docenas de tareas especulativas.

Autonomía alta para implementación, investigación reversible, descomposición y recomendaciones; autoridad de producto humana. El agente no se atribuye pruebas que no ejecutó, no marca `testeado` sin los tres, no confunde un placeholder con componente final, no altera el Sistema de Trabajo sin coordinación, no borra recursos por conjetura y no incorpora magia pausada, PvP o nuevos sistemas costosos sin aprobación.

## A2. Plantillas mínimas (usar cuando aporten valor, no nuevos formatos obligatorios)

### Ficha de funcionalidad / contrato compartido

```md
# [Funcionalidad o familia]
Hito / alcance: [referencia]
Coordinador: [persona]
Propósito jugable: [resultado esperado]
Madurez: [M0–M4 con evidencia, o por verificar]
Dependencias: [referencias D0–D3 y condición de desbloqueo]
Contratos: [C1–C7 aplicables, fuente común, productor y consumidores]
- Estable: [...]
- Ajustable dentro de: [...]
- Provisional/experimental: [...]
Recursos existentes / reutilización: [referencia y compatibilidad]
Componentes: [lógica, gesto, VFX, audio, etc.; producción/reutilizado/no aplicable]
Criterios de aceptación: [casos observables]
Evidencia y revisión: [commit/configuración, prueba y aprobación]
Limitaciones y notas: [...]
```

Para poderes usar su archivo existente `docs/habilidades/<skill_id>.md`; para acuerdos comunes una referencia única. No duplicar tarea ni contrato en cada variante.

### Tarea individual (extensión en cuerpo, frontmatter oficial intacto)

```yaml
---
id: [ID asignado por el sistema vigente]
dueño: [Lucho | Fabri | Gabi]
tipo: [lógica | gesto | vfx | integración | otra]
# habilidad: [skill_id, opcional]
prioridad: [alta | media | baja]
estado: no hecho
relacionadas: []
---
```

```md
## Qué hay que hacer
- Resultado jugable, hito/funcionalidad y alcance acotado.
- Reutilización esperada, contratos y dependencias con condiciones.
- Exclusiones explícitas cuando exista riesgo de crecimiento.
## Cuándo está hecha
- Criterio verificable y procedimiento de prueba.
- Compatibilidad y evidencias requeridas.
## Notas
- Fecha — quién — resultado, limitación, decisión o aviso al consumidor.
```

Para integración usar estados oficiales `sin hacer`, `hecho`, `testeado` y aprobación conjunta; el prefijo se confirma según documento original. No se requiere crear todos los registros hasta que exista necesidad real. Los textos de plantilla son campos ilustrativos, no YAML listo para registrar un ID real.

### Entrega y playtest

```md
Funcionalidad/tarea: [...]
Commit / versión / configuración: [...]
Contrato vigente y consumidores: [...]
Cómo reproducir: [...]
Resultado esperado y observado: [...]
Chequeos ejecutados (resultado): [...]
Aprobación humana: [pendiente / evidencia]
Limitaciones / defectos: [...]
Próxima acción y tarea relacionada: [...]
```

### Cambio transversal I2/I3

```md
Motivo y valor jugable: [...]
Contrato actual / propuesta: [...]
Alternativas compatibles: [...]
Afectados directos e indirectos: [...]
Costo total cualitativo o estimado: implementación, adaptación, prueba, oportunidad, mantenimiento
Plan de migración y reversión: [...]
Aprobación necesaria y evidencia: [...]
Pruebas a repetir y madurez afectada: [...]
```

## A3. Riesgos y decisiones pendientes de evidencia

Estas cuestiones no son preguntas que deban responderse todas antes de utilizar el plan. Claude debe resolver la parte operativa por auditoría/experimento y solicitar al equipo únicamente decisiones necesarias que excedan su delegación.

| Riesgo o pendiente | Consecuencia | Acción y momento |
|---|---|---|
| Estado real del repositorio y pruebas no comprobados aquí | Falso avance, backlog duplicado. | H0 ejecutar baseline, inspeccionar ramas y herramientas. |
| Limpieza de Godot y documentación | Perder fuentes, herramientas o referencias narrativas. | Antes de L1 comprobar worktree, recursos y conservación. |
| Herramientas Blender y prefijo E | Decisiones expresamente pendientes en Sistema de Trabajo. | H0 confirmar conservación selectiva y prefijo antes de ejecutar flujo. |
| Trigger L/F/G vs reutilizado/no aplicable | Integraciones que nunca se crean o tareas ficticias. | H0 coordinar adaptación de la skill sin cambiar estados oficiales. |
| Segunda etapa de alomancia no delimitada | Producir habilidades pausadas. | H0/L4–L5 identificar lista exacta; no asumir por nivel. |
| IDs/gestos faltantes y documentos discordantes | Contratos incompatibles. | H0 mapear fuentes, registrar huecos y reconciliar. |
| Rig histórico vs monigote, ropa fusionada | Reconstrucción de modelos/animaciones. | H1 prueba de referencia con malla y equipamiento. |
| Colisiones de edificios, escaleras y cuerpos despiertos | Impide traversal, combate y destrucción coherente. | H1 reproducir y resolver para zona de referencia antes de escala. |
| Destrucción sin WebGPU o divergente por red | Diferentes posibilidades jugables entre equipos. | H1/H2 prototipo, decisión de requisitos/fallback y autoridad. |
| Hardware y presupuestos históricos sin medir | Exigir rendimiento no viable o degradar Game Feel. | H0–H3 medir perfiles representativos, acordar umbrales. |
| Red web, autoridad y persistencia | Rehacer poderes, IA, objetivos o destrucción si se posterga. | H1 prueba temprana; H2 contrato; H3 aceptación cooperativa. |
| Controles, ranuras, estadísticas y curación | Contradicciones, especialización superficial. | H2/H4 validar prototipos y diseño activo, sin activar magia pausada. |
| Alcance de versión y fragmento del slice | Producción masiva sin criterio de salida. | H0–H2 elegir candidato y mínimos; H3 validar; H5 aprobar alcance de versión. |
| Derechos de assets, código y universo Mistborn | Restricciones de distribución/comercialización. | Inventario H0, revisar antes de publicación. |
| Merges sin PR, sin push hasta aprobación | Pérdida local, revisión limitada y conflictos. | Respetar acuerdo; respaldos locales apropiados, pruebas y revisión de impacto. Proponer cambios al equipo si hay incidentes, no modificar unilateralmente. |

## A4. Fuentes documentales y relación con esta planificación

Fuentes consultadas en el trabajo de planificación y antecedentes suministrados por el equipo. Los archivos se mencionan por sus nombres originales; sus ubicaciones pueden cambiar durante H0. El agente debe comprobar sus versiones en la rama y worktree pertinentes. Los registros generados no sustituyen su fuente original.

| Documento | Uso |
|---|---|
| `SISTEMA_DE_TRABAJO.md` | Acuerdo del 05/12/2026, fase 0, Git, estados, contratos de habilidades, automatización y tareas. Prevalece en operación. |
| `migracion-web.md` | Antecedente W, componentes web, presupuestos, atajos y limitaciones. No es roadmap vigente. |
| `METALES.md`, `arbol-de-habilidades.md`, `PLAN_PROGRESION.md` | Identidad de metales, inventario, controles y progresión histórica; reconciliar diferencias antes de fijar implementación. |
| `PERSONAJES.md`, `BIBLIOTECA_ANIMACIONES.md`, `ANIMACIONES.md`, `GUIA_ANIMACIONES_MIXAMO.md`, `GENERAR.md` | Referencias de modelos, rigs, clips, entregas y herramientas; no son lista activa de tareas. |
| `HISTORIA.md`, `HISTORIA_FLUJO.md`, `historia_mapa.html`, `kredik_shaw.md` | Historia, rutas, consecuencias, mundo y especificación arquitectónica; preservar fuente y generación. |
| `LORD_RULER.md` | Antecedente de patrones, fases y lenguaje de combate, sujeto al alcance activo de magia. |
| `PLAN_MULTIJUGADOR.md` | Experimentos y riesgos históricos de Godot; no mantener prioridad PvP ni transporte como decisión web. |
| `BASELINE.md` | Línea base histórica de Godot, no evidencia de web. |
| `TAREAS.md`, `REGISTRO.md` | Antecedentes de trabajo; reemplazados como organización operativa. |
| Decisiones 01–24 del taller | Fuente normativa de visión, metodología, contenido y roadmap; observaciones finales prevalecen sobre opciones inicialmente recomendadas. |
| Delegación expresa 25–30 | Autoriza la definición operativa de prioridades, integración, calidad, multijugador, reutilización e indicadores en este documento. |

**Cierre:** esta versión consolida la planificación del equipo. No modifica el repositorio ni los documentos originales, no crea la skill ni el backlog definitivo y no certifica compatibilidad, rendimiento o funcionalidades actuales. El primer paso operativo es contrastar H0 con el estado real y ejecutar o completar L1–L5 conforme al Sistema de Trabajo, utilizando este documento para priorizar el backlog posterior. Los cambios de alcance o fundamentos requieren las aprobaciones ya acordadas.
