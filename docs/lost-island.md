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
  sin la aventura ni recompensa de las montañas todavía. Geometría:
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
No inventa mundos anteriores ni reinicia el saldo o la energía.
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
territorio, sin cruzar la laguna ni bloquear la aldea. Los refugios
permiten recuperarse sin perder herramientas, el progreso del reto,
monedas ni fragmentos. Una recompensa opcional está registrada por
identificador único en el monedero.

La piedra móvil de la laguna activa un disco solar al empujarla.
El disco levanta los pasos de la laguna hacia el poblado. Las piedras
intermedias aparecen durante la marea baja (3,15 s), avisan durante
0,7 s y se hunden; los apoyos estables y las dos orillas permiten
descansar. Si la marea alcanza al jugador, este pierde energía y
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

Desde el Poblado Olvidado, el sendero del este continúa por un mirador, un
camino de ribera y dos pasos barridos por el agua. La espuma avisa del
siguiente golpe de la corriente; si alcanza al héroe, lo devuelve a suelo
firme. Después del refugio hay una galería detrás de la gran cascada.
El prisma de la galería abre el templo y habilita un atajo al poblado.
El fragmento sigue en el altar: hay que guiar los dos rayos a sus sellos
simultáneamente y llevar el dorado al altar. No hay temporizador.

Una ceiba caída explica el límite junto a la plaza, sin cambiar la ruta
obligatoria de la laguna. El machete también permite defenderse de la
pantera con Acción, mirando hacia ella. La derrota es opcional, de tres
golpes y persiste durante la partida.

En cada travesía, las boyas visitadas muestran una bandera turquesa y
se remarcan en su propia carta. No son puntos de control. Serpientes y
témpanos respetan los obstáculos de roca. Al llegar al sendero de las
montañas, una escena automática sigue sus curvas hasta el arco; el resto
del mundo y su fragmento aún no están disponibles.

## Comprobaciones

`npm test` incorpora:
- `test-island-adventure.mjs`: conexiones de las superficies, bloqueo sin
  empuje, paso de marea continua a velocidad del juego y nuevos intentos.
- `test-island-light-puzzle.mjs`: las 19.683 configuraciones, una única
  solución, trazado acotado y selección de espejos con cruceta.
- `test-island-jewel-progress.mjs`: 16 estados del portador, cobro único,
  conservación de saldo y energía, reinicio y límites de playa nevada.
- `test-island-return-voyage.mjs`: recorrido pilotable con vela/remo,
  corrientes, arrecifes, remolinos, monstruos, hielo y refugio.
