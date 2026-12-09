# Alrededores de Luthadel (L60)

Ver [README](README.md) para las fuentes y las marcas **(a verificar)** y **(propuesta)**.

## Qué dicen los libros

- Luthadel está en el centro del **Dominio Central**. Es la única ciudad del Imperio con muralla. Está junto al **lago
  Luthadel** y la cruza el río **Canal** (Channerel) (Coppermind: Luthadel; mapa del Imperio).
- La **calzada imperial** sale de la ciudad hacia **Fellise**; seguramente desde la Puerta del Hierro (Coppermind:
  Luthadel).
- **Fellise**: pueblo chico y próspero cerca de Luthadel, a **una hora en carruaje**. Granito blanqueado (lo contrario
  del negro de Luthadel), calles empedradas con **álamos** (aspen: su corteza no se mancha de ceniza), villas y
  mansiones de nobles en vez de fortalezas, barrios pobres como en todas partes. De noche, calles vacías. Entre Fellise y
  Luthadel hay un **camino alomántico**: barras de bronce clavadas en la tierra, en línea recta, para que los lanzamonedas
  y nacidos de la bruma viajen rápido. Ahí está la **Mansión Renoux** (Coppermind: Fellise).
- **Pozos de Hathsin**: cuevas cerca de Luthadel donde crecen las geodas de atium; para todos es un campo de trabajo
  forzado de skaa. Los presos bajan por un **desfiladero angosto y sofocante** y meten la mano en nichos de cristales;
  si no encuentran una geoda por semana, los matan a golpes. Después de la caída, los terrisanos viven ahí: edificios y
  refugios del campo minero, agua dulce, cultivos resistentes a la ceniza y ovejas de patas cortas en las lomas
  (Coppermind: Pits of Hathsin).
- **Ashmounts**: volcanes enormes del hemisferio norte que suelen salir de **tierra llana**, no de cordilleras. Su
  ceniza es **negra**. Cerca de Luthadel, en el mapa: **Tyrian** al oeste (en una isla del lago Tyrian), **Kalling** al
  norte y **Faleast** al sur (Coppermind: Ashmounts; mapa del Imperio).
- **Terris**: la tierra de los terrisanos, en las **montañas de Terris**, muy al norte; capital **Tathingdwen**. En la
  profecía, el Pozo de la Ascensión estaba ahí; Rashek cambió la geografía y lo escondió **debajo de Kredik Shaw**
  (Coppermind: Terris, Well of Ascension).
- Pueblos cerca de Luthadel en el mapa: Tresting (la plantación de Lord Tresting, donde empieza el libro), Holstep,
  Valtroux, Haverfrex, Arguois al norte; Suisna al sur; el Lago Negro al sureste.

## Distancias: el mapa del Imperio y el juego

Distancias reales en el mapa del Imperio (2048 px de ancho): de Luthadel a Fellise, ~30 px (una hora de carruaje, unos
10-15 km); a los Pozos, ~155 px al noroeste; al lago Luthadel, pegado al noreste; a Tyrian, ~150 px al oeste; a
Tathingdwen, ~600 px al norte. A escala real no entra en un juego web.

**(Propuesta)** comprimir alrededor de la ciudad, manteniendo direcciones y orden de distancias:

| Lugar | Dirección | En el juego (desde la Plaza de la Fuente) | Cómo |
|---|---|---|---|
| Lago Luthadel | este, pegado a la muralla (atlas; cambiado en L61, Lucho 2026-12-09) | elipse de 460 × 660 m con el centro en (1260, 160), orilla a ~90 m de la muralla, frente a la Puerta del Cinc | agua, se nada (como el río) |
| Calzada imperial | sale de la Puerta del Hierro hacia el oeste-suroeste | ~1,5 km de calzada | camino con postas |
| Camino alomántico | paralelo a la calzada | barras de bronce cada ~25 m, en línea recta | anclajes para acero |
| Fellise | oeste-suroeste | centro a ~2 km | pueblo chico: ~40 casas blancas, álamos, Mansión Renoux |
| Pozos de Hathsin | noroeste, por el camino de la Puerta del Acero | ~2,5 km | desfiladero, campo de presos, la cueva |
| Plantaciones skaa | alrededor, sobre todo al sur (la del sur, donde hoy está la aldea) | entre 0,5 y 1,5 km | campos marrones, chozas, capataces, casa del señor |
| Ashmounts Tyrian, Kalling, Faleast | oeste, norte, sur | de fondo, a 10-20 km | siluetas con humo, no se llega |
| Terris | norte lejano | de fondo; el camino está cerrado | ver abajo |

Lo de afuera es más ralo que la ciudad: caminos, campos, algún caserío. Hay que medir el costo (H1: carga, memoria,
cuadros) antes de construirlo entero.

## Terris (L68, baja)

**Bloqueada por ahora** (Lucho, 2026-12-08): las montañas de Terris se ven de fondo al norte, con nieve, y el camino del
norte termina en un puesto cerrado (barrera, guardias o derrumbe) que no deja pasar. Cuando la historia la necesite será
una zona aparte (montañas con nieve, pueblos de pastores, **Tathingdwen**).
