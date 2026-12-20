# La Isla Perdida y la ruta de regreso

Esta aventura continúa después del único fragmento del Mar Esmeralda.
La travesía original lleva a la isla mediante el mapa de Arkanis; no
concede el fragmento insular. El puerto de salida queda bloqueado hasta
que el jugador ilumina el Templo de la Luz y recoge expresamente la joya.

## Recorrido y progresión

- `LostIslandScene`: mapa de exploración, protagonista elegido y HUD
  compartidos. Las reglas de navegación son independientes del dibujo.
- `IslandTempleScene`: rompecabezas de espejos en primer plano, distinto
  del mural deslizante del Santuario de las Mareas.
- `IslandJewelRevealScene`: anima el fragmento de La Isla Perdida al
  sector noroeste original del portador. Regresa al exterior del templo.
- `IslandReturnVoyageScene`: viaje corto noroeste → sudeste por el Mar
  Esmeralda, con la balsa existente y peligros propios. No hay un quinto
  fragmento en el mar.
- `WorldMapScene` destino `nextWorld`: zoom al rótulo Las Montañas
  Heladas (830, 958 del mapa original 1220 × 1567).
- `FrozenMountainsArrivalScene`: llegada y pequeña orilla transitable,
  conectada con la [aventura de las montañas](frozen-mountains.md). Geometría:
  `frozenMountainsLandfall.ts`. Arte: `frozen-mountains-landfall.webp`.

## Templo de la Luz

La luz se traza desde el disco solar, avanza en la cuadrícula lógica
invisible para la navegación y se refleja según la orientación de nueve
espejos. Cada espejo alterna /, \\ y de canto (paso recto). El prisma
divide la luz en dos rayos que comparten un espejo. Cada color debe
llegar a su sello y el dorado al altar. No hay tiempo límite. Se
detectan ciclos para que el rayo jamás quede calculando indefinidamente.
Con flechas/cruceta se elige espejo y con Espacio/Acción se gira; también
se puede pulsar directamente sobre cada espejo en tablet. Pista y
reinicio son opcionales. Salir no concede la recompensa y las posiciones
se conservan dentro de la partida. Al resolver aparece la joya, que se
recoge aparte. No se publica la solución en los textos visibles.

`islandLightPuzzle.ts` contiene las reglas deterministas, y
`IslandTempleScene.ts` comparte ese mismo trazado para el efecto de luz.

## Fragmento y portajoyas

`villageProgress.ts` posee un cuarto indicador independiente
`islandFragmentObtained` y la función idempotente `obtainIslandFragment`.
La ruta normal no concede fragmentos de mundos anteriores ni reinicia el saldo o
la energía. Solo los saltos de prueba preparan los fragmentos de los capítulos
previos, sin activar sus recompensas ni sobrescribir lo ya conseguido.
`jewelHolder.ts` elige entre las 16 combinaciones de los cuatro
fragmentos disponibles. La textura de progreso normal utiliza el
arte original `Joya-trozos-1-3-4-7.png`; las otras combinaciones de
prueba reutilizan solo el sector correspondiente. El sprite proviene
de `trozo-isla-arkanis.png`. Elegir otro personaje reinicia la aventura;
recargar el navegador aún no restaura la partida completa.

## Regla de la expedición insular

La playa original mide 2304 × 1536; el camino de selva y poblado usa
una segunda pintura de 1536 × 1024. Se llega por el arco de la playa
tras recoger el machete junto al naufragio y cortar las lianas. La
acción contextual indica qué hacer, sin cambiar el significado de
los controles comunes. La selva tiene plantas que avisan con una
breve apertura antes de morder y un jaguar que persigue solo en su
territorio, sin cruzar la laguna ni bloquear la aldea. Si la energía
llega a cero se muestra Game Over, no hay resurrección en un refugio.
Los cofres opcionales tienen identificadores únicos en el monedero;
al cobrar muestran monedas y la cantidad en el lugar y resaltan el saldo
en el HUD. No se repiten ni el premio ni su efecto al reabrir el cofre.

La piedra móvil de la laguna activa un disco solar al empujarla.
El disco levanta los pasos de la laguna hacia el poblado. Las piedras
intermedias están divididas en dos grupos que alternan su ciclo de
6,2 s. Cada grupo da 2,19 s de paso y avisa durante 0,69 s antes
de hundirse. El apoyo central firme y las dos orillas permiten esperar
y preparar el siguiente cruce. Si la marea alcanza al jugador, este pierde energía y
regresa al último suelo firme. Al obtener el fragmento, Nara ofrece
un acceso rápido a la playa. No se puede zarpar antes de tenerlo.
`islandAdventure.ts` y `lostIslandShore.ts` definen mapas, huellas,
puntos del reto y ciclos; el estado local de la isla está ligado a la
partida de `VillageProgress` mediante WeakMap, no al personaje ni a
la sesión del navegador. M o el botón de mapa abre la carta.

## Travesía del sudeste

`islandReturnVoyage.ts` describe un mapa nuevo de 3780 × 2780, con
balizas de ruta, 27 arrecifes, tres remolinos, tres corrientes de viento,
dos serpientes marinas y cuatro placas de hielo a la deriva al
aproximarse al nuevo mundo. Reutiliza el sistema gráfico de la balsa
y la navegación de ocho rumbos. V / botón turquesa cambia vela alta
por remo; el remo reduce la deriva. La brújula indica el sudeste, y el
mapa M permite situar las amenazas. Un refugio intermedio restaura la
energía si se amarra y permite reaparecer en caso de naufragio. En el
embarcadero final, Espacio/Acción desembarca (no basta con acercarse).
No se añaden sellos ni requisitos artificiales para este viaje.
El estado de los peligros es local a la travesía.

## Gran Cascada y prisma solar

Desde el Poblado Olvidado, el sendero del este continúa por un mirador y un
camino de ribera. Hay seis puntos de desprendimientos en fases alternas:
las rocas entran desde encima de la vista, caen y levantan polvo al
impactar. Solo dañan al aterrizar. No hay círculos ni avisos de impacto
y se retiraron los tramos de corrientes dañinas. Después del refugio hay
una galería detrás de la gran cascada.
El prisma de la galería abre el templo y habilita un atajo al poblado.
El fragmento sigue en el altar: hay que guiar los dos rayos a sus sellos
simultáneamente y llevar el dorado al altar. No hay temporizador.

Una ceiba caída explica el límite junto a la plaza, sin cambiar la ruta
obligatoria de la laguna. El machete también permite defenderse de la
pantera con Acción, mirando hacia ella. Cada personaje tiene tres poses
de ataque para frente, espalda y perfil, y el golpe se resuelve en el
fotograma central. La derrota opcional requiere tres golpes, tiene cuatro
poses y persiste durante la partida. Las plantas nuevas bloquean el paso
hasta que se cortan; su brote aparece a los diez segundos de juego
insular activo y vuelve a formar una barrera unos instantes después.
Si el personaje está en la planta al madurar, puede alejarse sin quedar
atrapado. El mapa pausa la animación y el tiempo de rebrote.

En cada travesía, las boyas visitadas encienden un aro de bronce con luz esmeralda y
se remarcan en su propia carta. No son puntos de control. Serpientes y
témpanos respetan los obstáculos de roca. Al llegar al sendero de las
montañas, una escena automática sigue sus curvas hasta el arco, que
desemboca en el ascenso lateral.

## Comprobaciones

`npm test` incorpora:
- `test-island-adventure.mjs`: conexiones de las superficies, bloqueo sin
  empuje, marea a velocidad del juego, arco del machete, rebrote,
  accesibilidad de las plantas y seis desprendimientos.
- `test-island-light-puzzle.mjs`: las 19.683 configuraciones, una única
  solución, trazado acotado y selección de espejos con cruceta.
- `test-island-jewel-progress.mjs`: 32 estados del portador, cobro único,
  conservación de saldo y energía, reinicio y límites de playa nevada.
- `test-island-return-voyage.mjs`: recorrido pilotable con vela/remo,
  corrientes, arrecifes, remolinos, monstruos, hielo y refugio.

## Tótem de la Memoria

El tótem oculto de la playa es un punto de retorno global: se activa con Acción/Espacio y se ilumina. Al despertar junto a él se puede volver al naufragio y recoger el machete durante la nueva tentativa, o volver a la balsa si ya se obtuvo el fragmento insular. Los refugios y pequeñas referencias de la laguna y la cascada no sustituyen a este tótem.
