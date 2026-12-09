# Los edificios por dentro (L60)

Ver [README](README.md) para las fuentes y las marcas **(a verificar)** y **(propuesta)**. Las ubicaciones, en
[luthadel.md](luthadel.md).

## Kredik Shaw (L62 por fuera, L64 por dentro)

### Qué dicen los libros

- "La Colina de las Mil Agujas" en terrisano. El palacio del Lord Legislador, en el **centro** de Luthadel, entre las
  puertas del Estaño y del Cobre. Está construido **encima del Pozo de la Ascensión** (Coppermind: Kredik Shaw).
- **Muchas agujas y torres altísimas, de grosor distinto**: algunas tienen salas y escaleras adentro; otras son
  **varas finas de hierro**. **No tiene murallas exteriores.** Es tan alto que, 300 años después, nadie construyó algo más
  alto. Domina la ciudad "como un insecto de muchas púas", más grande que los torreones y los cantones (Coppermind:
  Kredik Shaw, Luthadel).
- Una **sala grande con cúpula** y murales (una montaña, una caverna grande, un estanque de luz y algo muy oscuro). En
  el centro, una **casita de piedra de un piso** con puerta de madera tallada en terrisano antiguo y la piedra labrada con
  dibujos curvos. Es la sala donde Kelsier creía que estaba el atium (el Trustwarren) **(a verificar: el nombre)**
  (Coppermind: Kredik Shaw).
- Alrededor se siente una **tristeza enorme**, como un aplacamiento fuerte y constante: es el Lord Legislador.
- Guardias con armadura sacados de la Guarnición, y muchos mataneblinos.
- Hay **celdas**: a Vin la encierran en una y de ahí la llevan a un **salón del trono**, donde la interroga Kar. Vuelve
  al salón del trono **rompiendo un vitral enorme** (Coppermind: Kredik Shaw).
- La entrada al Pozo de la Ascensión está en el **estudio del Lord Legislador**: un tramo de pared de varias toneladas
  que se abre con un tirón de hierro muy fuerte (casi solo él puede). Detrás, un pasillo baja a una **cámara de piedra**
  con un estanque chico (un par de metros) de metal líquido que brilla blanco (Coppermind: Well of Ascension).

### Lo que ya tenemos

`docs/kredik_shaw.md` (de Godot, portado en parte a `src/world/kredik.js`): meseta, cordón de picos, rampa, muralla
exterior e interior, torreón catedralicio, galería y nave del trono, complejo inquisitorial con la Torre del Inquisidor
(84 m), cinco niveles y tres subniveles. Se conserva lo que no contradice los libros.

### Cambios para que se parezca al libro

| Del diseño actual | Pasa a | Por qué |
|---|---|---|
| Muralla exterior e interior con torres y matacanes | Se sacan las dos (decisión 8 del README); las torres redondas quedan sueltas | El libro dice que no tiene murallas |
| Torres y agujas de catedral | Se suma un **bosque de agujas**: decenas de torres de grosores distintos y varas de hierro finas, unas pocas con salas | "Mil agujas"; además son anclajes para el acero y el hierro |
| Meseta con cordón de picos | Se conserva (la colina) | "Colina" en el nombre |
| Salón del trono | Con un **vitral enorme** que se puede romper | Vin entra por ahí |
| Subnivel 3 (cimientos) | Se suma el **estudio del Lord Legislador** con la pared que se abre con hierro, y el pasillo a la **cámara del Pozo** | Libro 2 |
| — | Sala con **cúpula y murales**, con la **casita terrisana** en el centro | Libro 1, cap. 14 |
| — | **Celdas** de presos, cerca del salón del trono | Libro 1, cap. 36-37 |
| — | Aura de **aplacamiento** cerca (efecto de pantalla y sonido) | Libro 1 |

## La Fortaleza Venture (L65)

La más grande de Luthadel; después de la caída, sede del gobierno de Elend (Coppermind: House Venture).

- Por fuera: **enorme y rectangular**, con una entrada para carruajes. **Ocho focos de luz de cal** con espejos detrás
  alumbran la fachada.
- Puertas principales → **vestíbulo** → **salón principal** (donde son los bailes).
- El salón: **cuatro o cinco pisos de alto**, varias veces más largo que ancho. Piso de baldosas que hacen un dibujo de
  curvas grises y blancas, como bruma. **Vitrales rectangulares** grandes a los dos lados (escenas del Lord Legislador y
  de la Profundidad, una masa violeta sin forma), iluminados por los focos de afuera. Entre ventana y ventana, **pilares
  tallados con animales de piedra arriba**, y debajo una **galería de un piso**, metida en la pared: en los bailes se baila
  en el centro y las mesas van bajo la galería.
- Al fondo, la **mesa de Straff Venture** en un balcón bajo metido en la pared. Del techo alto y arqueado, con
  contrafuertes y claves talladas, cuelgan **estandartes**.
- Arriba de la pared del fondo, un **balcón corrido** con baranda de hierro forjado en forma de enredaderas gruesas,
  con faroles chicos de **vidrio azul** en soportes de hierro con forma de enredadera. Se sube por una **escalera a la
  izquierda** con vitrales chicos.
- **(A verificar)** la biblioteca y el estudio de Elend.

## Los otros torreones (L63 por fuera, L65 por dentro)

Las diez grandes casas tienen un torreón en Luthadel, **hechos como las catedrales de Khlennium** (Coppermind:
Luthadel). Orden de poder antes de la caída: Venture, Hasting, Elariel, Tekiel, Lekal, Erikeller, Erikell, Haught,
Urbain, Buvidas.

**(Propuesta)** un kit de torreón catedralicio (nave alta con vitrales, torres, salón de baile, balcones, jardín
cerrado) con variantes por casa: proporciones, cantidad de torres, color de los vitrales y estandartes. Venture, la más
grande; Hasting con una **torre alta** **(a verificar: Kelsier la ataca de noche en el libro 1)**. Los bailes de la
historia ("Baile y casas nobles", `HISTORIA.md`) usan este kit.

## La tienda de Clubs (L63)

Carpintería de un maestro skaa, conocida como de las buenas; con aprendices que también son humeadores. La banda la usa
de guarida y Clubs mantiene una **nube de cobre** alrededor para que nadie los detecte (Coppermind: Clubs).

**(A verificar, de memoria del libro 1)** al frente, el taller con bancos de trabajo y madera; atrás, la cocina y la
mesa donde se reúne la banda; arriba, los cuartos (el de Vin); abajo, un sótano con una salida escondida. Lo que ya
construimos (`src/world/workshop.js`: planta, sótano y escalera) se reutiliza y se mueve.

## Ministerio de Acero (L63)

- **Cantones** con sede en Luthadel: Ortodoxia, Inquisición, Recursos y Finanzas (en el plano, junto a Kredik Shaw, salvo
  Finanzas, al suroeste). El de Finanzas: un edificio **imponente**, con un largo pasillo de entrada que termina en un
  **escritorio con un obligador**; casi sin decoración (Coppermind: Steel Ministry).
- **Puestos de aplacamiento** por toda la ciudad, a cargo del Cantón de la Inquisición: **(propuesta)** casetas en
  esquinas de los barrios skaa, con un aplacador adentro (sensación de tristeza alrededor).
- **Casa del Rito**, en The Cracks: edificio del Ministerio donde llevan a los presos antes de que los busque un
  inquisidor (Coppermind: Luthadel).

## La Plaza de la Fuente (L62)

Enorme. En el centro, un **patio elevado un metro y medio** (cinco pies) con **cuatro fuentes de tazón**. Está en el
camino de la Puerta del Acero a Kredik Shaw, cerca de la tienda de Clubs y de la calle Kenton. Ahí el Lord Legislador
hace **ejecuciones públicas**: todos los hombres de la ciudad están obligados a ir, se miran desde los techos y hay
**gradas para los nobles**. Los inquisidores decapitan y la sangre corre a las fuentes. Kelsier muere en un **patio chico
cerca de la plaza** (Coppermind: Square of the Survivor).

## La Mansión Renoux, en Fellise (L66)

**(A verificar, de memoria del libro 1)** villa noble de Fellise donde viven Vin (como Valette Renoux) y OreSeur; con
jardín, balcones y muro bajo. Kelsier entrena ahí a Vin de noche, entre la bruma.

## Los Pozos de Hathsin (L66)

Desfiladero angosto con grietas y nichos con cristales (las geodas de atium). Arriba, el campo de presos: barracas,
capataces, el pozo de agua. Es un lugar de los alrededores, no el foso de la historia (decisión 6 del README).
