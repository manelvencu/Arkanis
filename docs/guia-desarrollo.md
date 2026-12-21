# Guía de desarrollo de Las Tierras de Arkanis

Esta guía es el relevo técnico vigente para continuar el juego. Para jugar o consultar el estado de cada mundo, empieza por el [índice](00-indice-y-estado-actual.md).

## Arranque y estructura

El juego es una aplicación estática: **Phaser 4.2.1, TypeScript y Vite**, sin servidor de partida ni base de datos. El flujo de CI usa **Node.js 24**. El lienzo WebGL es de 1920 × 1080 y se adapta a la ventana con `FIT`. Muchas escenas trabajan a 960 × 540 lógicos y cámara ×2, con límites propios del mundo. Las coordenadas de navegación, física, texturas y HUD **no** son intercambiables.

| Ruta | Contenido actual |
| --- | --- |
| `src/main.ts` | Arranque, registro de escenas y orden de instalación de refinamientos. |
| `src/scenes/` | Escenas Phaser. Reciben `{ characterId }` y, cuando hace falta, datos explícitos de retorno o destino. |
| `src/*Refinement.ts` | Correcciones históricas que se instalan al arrancar. Si una escena no se comporta como su clase base, revisa qué refinamientos modifica `main.ts`; no añadas un segundo parche sin identificar el primero. |
| `src/gameData.ts`, `src/characterAssets.ts` | IDs de personajes, catálogo de recursos y escala visual. |
| `src/playableSceneUi.ts` | HUD compartido: vidas, nombre, título, objetos, monedas, menú; la cámara fija ignora el mundo. La energía y los avisos se dibujan por separado. |
| `src/coinWallet.ts`, `src/coinWalletHud.ts` | Saldo único de la aventura, cobros por identificador y sincronización de contadores. |
| `src/villageProgress.ts`, `src/trainingProgress.ts` | Estado mutable de aventura y persistencia limitada a cofres de entrenamiento. |
| `src/jewelHolder.ts` | Selección de la textura del portador según los fragmentos efectivamente obtenidos. |
| `src/*WalkableGrid*.ts`, `src/*CollisionMap*.ts` | Modelos de navegación y colisión de las escenas de rejilla. |
| `src/fireLandsNavigation.ts`, `src/fireLandsAdventure.ts` | Geometría y reglas del exterior de Fuego; el arte base no contiene lógica. |
| `src/fireVolcanoCourse.ts` | Geometría, física y reglas deterministas del tramo lateral de Fuego. |
| `public/assets/` | Arte, fuentes, mapas y texturas servidos con rutas relativas. `vite.config.ts` mantiene `base: './'` para no romper Pages bajo `/Arkanis/`. IM Fell English se sirve localmente con su licencia SIL OFL 1.1; no depende del CDN externo de fuentes. |
| `scripts/`, `.github/workflows/` | Exportaciones, pruebas, troceado de láminas de interiores y despliegue. |

### Escenas y contratos

- **Inicio:** `IntroScene → CharacterSelectScene → TrainingScene`. La selección abre una aventura nueva. El entrenamiento conserva su escena mientras visitas `CabinOneScene`, `CabinTwoScene` y `CabinThreeScene`; la energía se conserva en el estado de aventura y las monedas en el monedero común.
- **Aldea:** `WorldMapScene → AldeaScene`, con `VillageCabinScene` para monedas, vino y bendición; `ChurchInteriorScene` para el sacerdote y el portador. El regreso vuelve por la entrada correspondiente. La salida normal de La Aldea (C30F6) no se activa hasta recibir el portajoyas del párroco; sin él se muestra un aviso y se puede retroceder. Los accesos del menú de pruebas conservan su independencia. El mapa admite transiciones por destino (`aldea`, `fire`, `desert`), evitando repetir la secuencia completa de introducción. El destino Fuego amplía al centro del rótulo pintado en el suroeste (315, 1195 en la imagen original de 1220 × 1567).
- **Herrería:** desde la puerta de la casa de la cantera, Espacio/acción abre `FireWorkshopScene`; al salir se reanuda el mismo exterior. Consulta el [taller y su puzle](fire-workshop.md).
- **Fuego:** `FireLandsScene → FireVolcanoScene → FireJewelRevealScene → FireLandsScene`. El retorno del interior usa `returnFromVolcano: true`, no la entrada inicial. Una vez conseguido el fragmento, el portal del noreste en el exterior lleva al mapa con `startAtMap: true, destination: 'desert'`.
- **Desierto:** `DesertScene` duerme al abrir `TempleScene`, `DesertMarketScene` o `MazeScene`. Templo y tienda vuelven al exterior; el laberinto entrega el fragmento a través de `DesertJewelRevealScene` y su salida lleva a `WorldMapScene` (destino `emeraldSea`, zoom sobre el rótulo), después a `EmeraldSeaScene`. El Mar Esmeralda comienza en la [orilla jugable](emerald-shore.md); una vez montada la balsa se abre `EmeraldVoyageScene` ([travesía](emerald-voyage.md)). Dos sellos de marea habilitan `EmeraldSanctuaryScene` ([mural](emerald-sanctuary.md)); el fragmento se concede en `EmeraldJewelRevealScene` y se vuelve a la balsa. Tras el temporal y la niebla, `WorldMapScene` amplía el rótulo de la Isla Perdida y abre `LostIslandScene`.
- **La Isla Perdida:** `LostIslandScene → IslandTempleScene → IslandJewelRevealScene → LostIslandScene`. La salida desde el templo sin premio también regresa al mapa insular. El cuarto fragmento habilita el embarque en `IslandReturnVoyageScene`; al desembarcar, `WorldMapScene` hace zoom sobre Las Montañas Heladas antes de iniciar `FrozenMountainsArrivalScene`. Consulta [La Isla Perdida](lost-island.md).
- **Las Montañas Heladas:** `FrozenMountainsArrivalScene → FrozenMountainsScene → FrozenFishingScene → FrozenJewelRevealScene → FrozenMountainsScene`. El descenso conecta con el destino `afterFrozen` del mapa. Consulta [Las Montañas Heladas](frozen-mountains.md).
- **Superposiciones:** `JewelInventoryScene` pausa y reanuda el mundo de origen. `DevMenuScene` ofrece accesos de prueba sin simular el flujo normal. `GameOverScene` general vuelve al entrenamiento; en Fuego se priorizan refugios o puestos seguros propios.

### Reglas que hay que mantener

1. **Los pies deciden dónde se puede caminar.** En navegación cenital, parte de superficies autorizadas y descuenta huellas de edificios/rocas. Una textura alta puede tapar al personaje cuando pasa detrás; su tejado no debe contar como colisión. Ordena la profundidad por el punto de contacto con el suelo. La rejilla es herramienta de definición cuando aplica, no elemento de la escena final.
2. **HUD y mundo usan cámaras independientes.** Para elementos creados después del HUD, usa `ignoreWorldObject` en los que pertenecen al mundo y `showOnUiCamera` en indicadores de pantalla. No conviertas una etiqueta fija en un objeto del mapa. Una entrada debe conservar tamaño, orientación y progreso en el retorno.
3. **La habilidad no cambia con el personaje.** Las diferencias visuales no cambian velocidad, alcance o cuadro de colisión. Al añadir una escena, conserva `characterId`, carga el catálogo común y usa claves de textura y de animación que no reutilicen por error las imágenes del jugador anterior.
4. Si una acción depende de una tecla mantenida, distingue pulsación única (`JustDown`) de movimiento continuo. Los listeners añadidos a teclado o juego deben retirarse al cerrar o reiniciar la escena. Revisa también la alternativa táctil para las acciones nuevas.
5. El estado de aventura conserva la energía y los fragmentos. El [monedero de la aventura](coin-wallet.md) conserva el único saldo de monedas. Registry refleja el saldo, no lo restaura al cambiar de escena.

### Controles táctiles en tablets

`src/touchControlLayout.ts` centraliza la elevación de controles de juego: 160 px en el lienzo 1920 × 1080 (aproximadamente media altura del mando de dirección), escalados a 80 px en los interiores lógicos de 960 × 540. Se mantiene la coordenada horizontal, el tamaño y las acciones. Tanto las figuras y sus etiquetas como el punto de referencia del gesto del mando se desplazan juntos. Usa `raisedTouchY` también para salto, acción y vela en las pantallas con controles propios. El HUD y los botones de los puzles no se desplazan.

Los mandos usan las imágenes de artefactos mágicos de `public/assets/ui/touch/` (reposo y pulsado, lienzos alfa 256 × 256 homogéneos). `magicTouchControls.ts` carga y cambia los estados sin modificar el área táctil ni la escala. Dirección azul, acción rubí, salto ámbar y vela/remo turquesa; la última indica el modo de navegación real. Conserva los eventos y el control por teclado al añadir nuevos mundos. En el laberinto del Desierto, el botón de acción y Espacio son equivalentes tanto para desplegar la alfombra como para recoger el fragmento. Se consume la pulsación una sola vez por frame sin acumular acciones fuera del objetivo.

## Personajes y arte

| ID | Identidad visual | Convención |
| --- | --- | --- |
| `tiana`, `lupe` | Mantienen vestuario, paleta y proporciones del arte original. | Los PNG de marcha cenital existentes se conservan. |
| `manel` | Adulto, camiseta negra de manga corta, gorra de camuflaje, vaqueros largos, cinturón de excursionista, mochila con linterna colgante y botas verde oscuro. | Fotogramas cenitales WebP; independiente del retrato de selección. |
| `cintia` | Adulta, rubio oscuro, camiseta blanca de manga corta, vaquero corto, botas negras, pañuelo rojo y sombrero negro. | Fotogramas cenitales WebP; independiente del retrato de selección. |

Los recursos se agrupan en `public/assets/characters/<id>/`. El arte cenital está en `walk-down/`, `walk-up/` y `walk-right/`. Cada dirección tiene reposo y las dos fases de zancada; la izquierda refleja la derecha con `flipX`. Intercala el reposo como postura de paso cuando corresponda para que **se muevan brazos y piernas**, no solo el centro del dibujo. Normaliza el lienzo y alinea la base antes de cortar filas o animaciones. La resolución del archivo no decide el tamaño del cuerpo físico.

Las escenas nuevas cargan los fotogramas cenitales con `getCharacterAssets(id)`. Para una escena lateral usa `getCharacterPlatformAssets(id)` y los assets `platform/`: `side`, `side1`, `side2`, `jump-rise`, `jump-fall`, `push-01`, `push-02`. Mantén las proporciones, accesorios y colores entre poses; en el interior del volcán el anclaje común de pies es el **94 % del alto** del lienzo. Los retratos originales se resuelven desde `src/assets/portraits.ts`; los adultos usan `public/assets/characters/<id>/portrait.webp`. Antes de dar por buena una lámina, comprueba el canal alfa real y mira las poses al tamaño de juego, no solo el PNG ampliado.

## Progreso, guardado y portador

| Qué | Fuente | Cuándo se conserva |
| --- | --- | --- |
| Cofres leídos del entrenamiento | `trainingProgress.ts`: conjunto de identificadores por aventura. | Sobrevive a salir y volver a entrar en la cabaña, no al iniciar otra aventura ni recargar. |
| Vasijas, runas y progreso de los retos del entrenamiento | Instancia de `TrainingScene`. | Mientras se pausa o duerme la escena; los retos pueden reiniciarse en un nuevo intento. |
| Saldo acumulado de monedas, cobros únicos y gastos | `coinWallet.ts`. | Entre pantallas y al reintentar dentro de la partida. Se reinicia al elegir personaje para una nueva aventura. |
| Energía, objetos del Desierto, portador y fragmentos | `villageProgress.ts`; algunas cifras se reflejan en Phaser Registry. | Dentro de la aventura en memoria. Elegir personaje para empezar una nueva aventura reinicia ese estado. |
| Arcones abiertos, losetas disponibles, pasos protegidos y puesto seguro | Estado `FireAdventureProgress` en Registry bajo `arkanis.fireLands.<id>`. | Visitas exterior/interior y recuperación dentro de la partida. Se elimina el registro correspondiente al iniciar una aventura nueva con ese personaje. |
| Refugios, protección y bloque empujable del volcán | Estado de `FireVolcanoScene` y `fireVolcanoCourse.ts`. | Dentro del intento en el volcán; salir y volver inicia otro intento. |

En La Aldea, el sacerdote entrega el portador. Los fragmentos se conceden **una vez** por aventura; el fuego, el desierto, el mar y la isla ocupan sectores diferentes. No habilites una salida solo por mostrar una imagen de recompensa: la condición debe leer el logro real. La cinemática del Desierto muestra el portador previo, con Fuego si ya se obtuvo, y encaja el Desierto antes de mostrar la variante final. Para ambos usa `holder-fire-desert.webp`, optimización del arte existente `Joya-trozos-1-4.png`. El atajo al laberinto sin haber jugado el Fuego no concede ni muestra esa pieza. El HUD y el inventario comparten esta selección de arte, también en el Mar Esmeralda y en la llegada a la isla. El Mar usa el sector azul original y `holder-fire-desert-sea.webp` (arte existente `Joya-trozos-1-3-4.png`); cualquier combinación de atajos de pruebas muestra solo piezas reales. Los sellos de marea no son fragmentos. La Isla Perdida añade su sector original (noroeste) a la variante normal `Joya-trozos-1-3-4-7.png`, con 16 combinaciones independientes disponibles. Los demás cuadros de ensamblaje del directorio `story/` son arte preparado, no progreso activado.

## Campamento de aventureros: zona de entrenamiento

La zona conserva la ilustración original y los tres interiores con narrativa y cofres. El nuevo arco exige cuatro habilidades demostradas, no la recogida de todas las monedas ni la lectura de todos los cofres. Se evalúan acciones reales de movimiento, magia, empuje y salto. Consulta [documentación del entrenamiento](training-adventurer-camp.md).

Los nuevos recursos están en `public/assets/training/`. Son siete texturas WebP con transparencia: `ze-brambles` (zarzas), `ze-block` (bloque), `ze-plate` (placa), `ze-gate` y `ze-gate-open` (misma escala y anclaje), `ze-log` (tronco) y `ze-arch` (arco de runas). Los seis diseños base fueron validados por Manel antes de integrarlos; la séptima textura representa la verja abierta. No se altera el fondo para cambiar su estado. Las pruebas verifican transparencia, dimensiones, ausencia de recursos repetidos y paso abierto real en la verja.

## Tierras del Fuego: qué tocar y dónde

### Exterior

Mapa fijo de 4096 × 3072 píxeles. La geometría está definida sobre la misma ilustración a **1400 × 1050** y se escala al mundo. Consulta [navegación](fire-lands-navigation.md) y no edites el fondo para mover una casa o grieta. El primer poblado mantiene las cuatro viviendas aprobadas. Los elementos con huella sólida bloquean solo su base real. Los cuatro aldeanos pasean sin impedir al jugador el paso; la malla de rutas debe evitar huellas y riesgos, incluso tras añadir una vasija o árbol.

`scripts/scan-fire-lands-lava.mjs` escanea la ilustración a 1400 × 1050 px, distingue lava incandescente del suelo, excluye caminos de enlace y partes doradas de la arquitectura y genera `src/fireLandsLavaMask.ts`: intervalos horizontales de calor sobre terreno transitable. Si cambia el mapa o su geometría, regenera la máscara y revisa visualmente la superposición. La escena no modifica la ilustración. `FIRE_CACHES` declara cinco alijos finitos: tres losetas en el poblado, tres en la cantera, tres en la atalaya, dos en la encrucijada y dos de reserva cerca del portal. Cuatro son refugios que reponen energía; el último es opcional, sin curación.

Abre un arcón una sola vez para recibir su contenido. Los cofres se muestran al 80 % de su tamaño anterior; una animación lleva cada loseta al contador del HUD sin alterar el inventario real. Al acercarse a una grieta, una previsualización tenue indica el lugar donde se puede colocar una loseta. **Espacio** o acción táctil coloca una loseta en el tramo caliente cercano a los pies que tenga soporte sólido, descuenta una unidad y protege únicamente su propia superficie: el resto de la grieta sigue quemando. No hay puntos de colocación fijos, ni contador de grietas, ni obligación de gastar losetas para entrar al volcán. La loseta **no se recoge ni se reutiliza** y no amplía la zona de paso sobre precipicios. Caer por daño no deshace los arcones abiertos, inventario ni posiciones de losetas puestas, que persisten en `FireAdventureProgress.placedTiles` durante la aventura. El mapa general distingue losetas colocadas y arcones. G (o DAÑO) activa la superposición magenta del daño del suelo y las coordenadas de los pies; también funciona junto con el mapa M para revisar falsos positivos. No modifica la máscara ni los daños. Suelta y vuelve a pulsar la acción; una colocación inválida no consume recursos.

Cuatro guardianes de obsidiana hostiles patrullan de forma independiente la cantera, la atalaya, la encrucijada y la plataforma del portal. No hay guardianes en el poblado inicial ni en la plataforma de la Cámara. Detectan al personaje dentro de su territorio, persiguen durante un tiempo limitado a menor velocidad que el protagonista y causan 15 puntos de daño al alcanzarlo. Se puede escapar sin necesidad de combatir; no siguen fuera de su territorio, por grietas ni a los puestos seguros. La lógica está en `fireLandsGuardianBehavior.ts` y la animación en `fireLandsGuardian.ts`; al recuperar energía por derrota se reinician sus patrullas.

### La Fragua del Volcán

Nivel lateral con cámara de avance. Llega al interior desde el volcán del noroeste tan pronto como alcances su entrada; no hay una condición artificial de grietas tapadas. Las bolas de lava salen sin aviso de emisión ni círculos marcadores; algunas suben desde el suelo y otras caen del techo. Los puntos de control son tótems de piedra con runas de lava, de altura similar al personaje; la runa se ilumina al activarlos. No se muestran instrucciones de solución durante el reto. Hay tramos de salto y un bloque que se empuja sobre una placa para abrir una reja. La protección y los refugios están separados de la energía del exterior. Al caer en lava o agotar la protección, el intento retoma el último refugio; el progreso exterior no se pierde. Acercarse al fragmento tras superar la reja concede el logro y muestra la cinemática. Escape o el botón de retorno permiten abandonar el interior sin concederlo.

Ajusta huecos, apoyos, márgenes de salto, puntos de control, placa o surtidores en `fireVolcanoCourse.ts`. Cambia el dibujo y textos en `FireVolcanoScene.ts`. Si cambias alturas o saltos, prueba el recorrido entero tanto en teclado como con el mando táctil en pantalla antes de publicar.

## Comprobaciones antes de publicar

Desde la raíz, con Node.js 24:

```sh
npm install
npm test
npm run build
# Pruebas individuales (equivalentes a npm test):
node scripts/test-character-assets.mjs
node scripts/test-fire-lands-navigation.mjs
node scripts/test-fire-lands-adventure.mjs
node scripts/test-fire-volcano.mjs
node scripts/test-fire-jewel-progress.mjs
node scripts/test-fire-lands-guardian.mjs
node scripts/test-village-explorer-assets.mjs
node scripts/test-church-priest-asset.mjs
node scripts/test-training-props.mjs
node scripts/test-training-trials.mjs
node scripts/test-training-action-assets.mjs
node scripts/test-coin-wallet.mjs
node scripts/test-emerald-shore.mjs
node scripts/test-emerald-voyage.mjs
node scripts/test-emerald-sanctuary.mjs
node scripts/test-lost-island-shore.mjs
npm run dev
```

`npm run build` ejecuta TypeScript sin emitir y construye `dist/`. `npm run preview` sirve el empaquetado para probar las rutas finales. Para regenerar los planos SVG del laberinto, usa `npm run export:maze`. Las pruebas de modelo no sustituyen una partida en navegador:

- **Inicio:** selección de los cuatro protagonistas; recorrer al menos una escena de entrenamiento e interior sin fotogramas ausentes ni cambio de identidad.
- **Fuego exterior:** probar entrada, puentes, poblado, alijos, consumo único, persistencia al volver, daño dentro/fuera de la loseta, huida de los guardianes, recuperación y portal bloqueado sin fragmento.
- **Volcán:** probar una caída, una bola ascendente y otra descendente sin aviso, el empuje del bloque, reja, último refugio, recompensa y retorno. Confirmar que no se concede el fragmento al salir por Escape.
- **Mar Esmeralda:** verificar límite costero, hacha, cuatro palmeras, empujes, recursos únicos, contador y las seis fases hasta balsa lista; embarque, rumbo libre, corrientes direccionales, sellos, entrada al santuario, mural, tercer fragmento y llegada por bruma a la isla.
- **Isla y regreso:** probar herramientas, lianas, pasos temporales, obstáculos, pistas, templo bloqueado hasta cumplir sus condiciones, puzle de luz (sin premio si se abandona), cuarto fragmento único y partida al sudeste sin conceder una pieza al desembarcar.
- **Montañas:** probar subida, troncos, viento, cuerdas, caña, cinco capturas, recogida explícita del fragmento y llegada al mapa del bosque por la ladera de descenso.
- **Historia:** comprobar que el portador muestra solo los fragmentos ganados y que el portal lleva al Desierto. Verificar de nuevo el laberinto después de tocar la joya o los controles compartidos.
- En navegador: controlar la consola y las peticiones de assets, comprobar HUD y resolución normal y estrecha, y verificar que una pulsación táctil de salto/dirección puede convivir con la otra.

### GitHub Pages

El workflow `.github/workflows/deploy-pages.yml` se ejecuta en cada push a `main` y admite disparo manual. Instala con Node 24, ejecuta `npm test`, compila, sube `dist/` y luego ejecuta un trabajo de Pages distinto. Revisa **build y deploy** de la misma revisión. Después abre [el sitio publicado](https://manelvencu.github.io/Arkanis/), fuerza recarga si procede y valida la pantalla real. El workflow de corte de interiores es independiente y no sustituye al despliegue.

No publiques pruebas sueltas de consola, archivos temporales ni copias completas de las láminas si solo son necesarias las texturas finales. Los asset paths son sensibles a mayúsculas en Pages.

## Antes de añadir el siguiente mundo

1. Define la entrada y la salida con su condición de progreso, y la escena de llegada aunque sea un prototipo reconocido.
2. Traza primero superficies y obstáculos de la imagen a tamaño real; luego añade decoración, NPC y recompensas. Comprueba el camino legal entre puntos de aparición y objetivos.
3. Elige un reto propio, marca qué peligros dañan realmente y diseña cómo volverse a levantar sin perder recursos irrecuperables por error.
4. Conecta el fragmento real al portador y a la narración; no presupongas que se jugó un mundo anterior si existe un atajo para probarlo.
5. Añade pruebas de lógica, una comprobación en navegador y un documento breve con coordenadas, recursos y decisiones. Actualiza el índice solo después de comprobar el estado real.

## Verificación de la aventura de Fuego (revisión 2026-12-17)

- Cinco suites `npm test` y compilación TypeScript/Vite: correctas. Navegación: 62.050 puntos de muestreo conectados y 47 tramos seguros de patrulla; los cinco puntos aislados de la malla de muestreo no afectan a las rutas de objetivos verificadas.
- Navegador Chromium: selección real y animaciones de los dos adultos, marcha en cuatro direcciones, disparo y transición a La Aldea; cambio de identidad sin reutilizar texturas de otro personaje. Las cuatro identidades pasan la validación de 9 fotogramas cenitales y 7 laterales.
- Exterior: apertura de arcón sin duplicar recursos, daño en el foco de grieta y protección tras colocar la loseta, acción táctil, mapa centrado, siete sellos, entrada y conservación al volver del volcán. La conectividad entre objetivos se verifica aparte por geometría; la comprobación de acciones en navegador coloca al jugador en sus proximidades para aislar cada caso.
- Volcán: recorrido completo con entradas de control, saltos, empuje hasta la placa y dos refugios sin recibir impactos; controles de toque y avatar de Cintia. Pruebas independientes confirman también caída, impacto de lava y retorno al refugio. El fragmento se concede una sola vez.
- Portador: cinemática real, variante del fuego 1/8, retorno al exterior y visualización del portador desde el HUD; el desierto se registra aparte.

La validación familiar del ritmo, dificultad y estética no se sustituye por estas pruebas automatizadas. Sigue pendiente diseñar el juego completo de los mundos posteriores al Desierto; tampoco hay todavía un guardado de partida completo tras recargar.

## Pulido y renovación de NPC (revisión 2026-12-18)

- Ocho suites de regresión y compilación correctas. Navegación: 62.376
  puntos de muestreo conectados, cinco aislados sin afectar objetivos, 20
  tramos de patrulla seguros. La ruta a la cámara tiene un cruce térmico
  que no se puede rodear sin daño.
- Chromium: cruzamos el puente noroeste con una flecha, colocamos una loseta,
  atravesamos la zona protegida con energía intacta y pisamos un tramo vecino
  de la misma grieta: perdió 10 puntos. El arcón entrega sus tres unidades
  una sola vez, anima los sprites hasta el indicador y mantiene el conteo.
- Guardián: contacto real quitó 15 puntos a Manel; escapar de su territorio
  detuvo la persecución y el mapa pausó su estado.
- Volcán: 13 saltos, dos tótems activados, placa y reja superadas; el
  fragmento sigue desbloqueándose, sin ayudas de solución ni preavisos.
- La Aldea: explorador verde renovado y animado en tres direcciones;
  misma patrulla y pausa al hablar, huella ajustada a sus pies y versión interior coherente.
  En iglesia, el párroco conserva su papel y posición con proporciones
  naturales y parpadeo; acercamiento y entrega del portador comprobados.

## Revisión de supervivencia (18/12/2026, posterior al pulido)

- Escaneo completo de 1.470.000 píxeles de la referencia: 34.757 píxeles
  de calor sobre suelo transitable; contraste visual en las seis plataformas.
  No se modificó el fondo. Las ocho suites y el build pasan.
- Cinco arcones, 13 losetas en total, 11 antes de la cámara si se recogen
  los cuatro refugios y dos de reserva en el portal. El análisis geométrico
  de ruta muestra que buscar caminos fríos reduce mucho el gasto;
  se comprobaron dos cruces distintos con una sola loseta cada uno en la
  grieta de acceso al volcán. La dificultad no depende de un contador.
- Chromium: Cintia abrió un arcón, previsualizó y colocó donde pisaba
  en el poblado, dejó de perder energía sobre la loseta, puso otra en la
  misma red de lava más adelante; la acción repetida desde una loseta
  protegida no gasta otra. Entró en la Cámara con inventario cero y
  dos posiciones colocadas, regresó con ambas coordenadas intactas.
- Cuatro guardianes comprobados individualmente en Chromium: persecución,
  daño de 15 puntos y escape al salir del territorio. Los 22 tramos
  de los aldeanos del poblado permanecen libres de lava.

### Mando USB en navegador

Arkanis usa la Gamepad API como tercera entrada, sin reemplazar teclado ni
controles táctiles. Conectar un mando y pulsar un botón en la ventana del juego
hace aparecer «Mando» abajo a la derecha. Si el navegador ofrece el mapeo
estándar se usa la posición de las teclas tipo SNES. Si es un mando genérico
(como Hizue), se abre una calibración que pausa el juego y permite asignar cada
dirección y pulsador físico; la asignación queda guardada por identificador del
mando en el navegador. Se puede recalibrar desde el mismo botón.

- Cruceta: desplazamiento / selección / puzle.
- A: acción, interacción, disparo y confirmación de menús.
- B: salto (ZE y Cámara del Fuego).
- X: vela/remo; Y: mapa cuando la pantalla lo ofrece.
- START: menú de pausa (también P o el icono del HUD); SELECT: volver de paneles con Escape o reiniciar el reto.
- En el menú, cruceta para elegir y A para confirmar. Cómo se juega vuelve al menú sin reanudar la aventura. M / Y abre el mismo mapa que el menú; no hay mapa en ZE ni en La Aldea o sus interiores. J o tocar el título abre el portajoyas cuando esté disponible. La calibración USB existente conserva el mismo botón físico START.
  de empuje en ZE / herrería (no abandona la Cámara del Fuego).
- En selección de personaje, cruceta y A.
- Se liberan las teclas virtuales al desconectar, perder foco, calibrar o cambiar
  de escena. Hay que soltar el mando antes de la siguiente acción.
- `src/gamepadBindings.ts` contiene el mapeo y `src/gamepadSupport.ts` el puente
  único de entrada; comparte las rutas de teclado ya existentes.
- `node scripts/test-gamepad-bindings.mjs`: regresión de mandos estándar y
  genéricos, con calibración de ejes y botones, diagonales y zona muerta.
  La verificación física del modelo concreto depende de que el navegador lo
  reconozca como gamepad.

### Velocidad en interiores

Auditoría desde la zona de entrenamiento: las tres cabañas de ZE, las
tres variantes de La Aldea (monedas, vino y bendición) y la iglesia
aplicaban el desplazamiento del grid dos veces por fotograma. La escena
movía el sprite y sincronizaba su cuerpo; Arcade Physics volvía a aplicar
ese mismo desplazamiento en `postUpdate`. No era un problema del mando ni
del zoom. Las mediciones reales del navegador confirmaron el factor 2.

Las habitaciones gobernadas por grid usan `useGridControlledBody` de
`src/interiorWalking.ts`: el cuerpo se actualiza para consultas de
posición, pero Arcade no vuelve a trasladar al personaje. El paso común
es 135 unidades/s, frente a las 180–190 de los exteriores. Las salas y los
mapas de colisión, los premios, los diálogos y las salidas se conservan.
El templo ya daba un solo paso y conserva su velocidad; ahora también
declara explícitamente el grid como autoridad de movimiento.

En la herrería el movimiento por casillas era de aproximadamente
366–394 unidades/s, demasiado rápido. Ahora la duración de cada paso
depende del tamaño de la casilla: 150 unidades/s al caminar y 110 al
empujar, con animación acompasada. No modifica las reglas del puzle.
La tienda del desierto mantiene al jugador inmóvil durante la compra.
El Santuario de las Mareas usa un desplazamiento continuo sin cuerpo
Arcade (233 px/s a zoom 1, frente a 270 px/s en los interiores a zoom 2);
no presentaba doble paso. La Cámara del Fuego mantiene su física lateral,
salto y obstáculos, igual que los retos exteriores del laberinto y mar.

Regresión: `node scripts/test-interior-walking.mjs` prueba el
`postUpdate` real de Arcade, la marcha y bloqueo de los siete mapas
de cabañas/iglesia y los tiempos de paso y empuje de la herrería.

### Acceso de desarrollo y energía del fragmento del desierto

El acceso de desarrollo no se dibuja ni carga como botón en el HUD.
Se conserva un acceso reservado mediante la combinación de teclado
acordada con el director del proyecto, sin indicaciones visibles.
La entrada por teclado requiere un evento real y no se activa con el mando
ni con controles táctiles; Escape vuelve a la pantalla previa. Al elegir
otra pantalla se descarta la pila anterior (incluidas las escenas pausadas
o dormidas). La combinación no es una contraseña ni una medida de control
de acceso a código público.

El fragmento del laberinto del Desierto de Mil Soles restaura la energía
al 100 % al ser obtenido por primera vez. El estado global, el indicador
del HUD y la cinemática reflejan esa recompensa; reintentar la recogida
o visitar el altar después no cura al personaje de nuevo.

### Controles y ayuda visible

La portada y la selección incluyen **Cómo jugar**. También se abre con `?`
durante la partida y se cierra con `Esc`, sin que el mundo avance en segundo
plano. `Ctrl + Alt + T` alterna los mandos táctiles en todo el juego y conserva
la preferencia en el navegador; no modifica el teclado, el mando USB ni los
botones de los menús y puzles.
