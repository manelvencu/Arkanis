# Arkanis: estado actual y documentación

Esta página describe el juego que ejecuta esta revisión, no todas las ideas que se han barajado. El código de la revisión manda si una nota histórica no coincide. Para instalar, modificar, verificar y publicar, consulta la [guía de desarrollo](guia-desarrollo.md).

## La aventura

La Joya de Arkanis se rompe en ocho fragmentos. El objetivo narrativo es reunirlos en el portador dorado y devolver la joya a la torre más alta del Castillo. Los protagonistas comparten las mismas capacidades; la diferencia es visual.

| Tramo | Qué se puede jugar | Siguiente paso |
| --- | --- | --- |
| Inicio | Intro, selección de Tiana, Lupe, Manel o Cintia. | Entrenamiento. |
| Entrenamiento | Cuatro retos: destreza entre zarzas, magia con vasijas, fuerza empujando un bloque a una placa y salto sobre un tronco. Se conservan las monedas y las tres cabañas. | El arco de las cuatro habilidades permite el viaje por el mapa a La Aldea al superar los cuatro retos. |
| La Aldea | Exploración, vecinos, cabañas de monedas, vino y bendición, e iglesia. Explorador con marcha animada y párroco renovado; este entrega el portador. | Con el portajoyas del párroco se desbloquea la salida a Las Tierras del Fuego. |
| Tierras del Fuego | Poblado de basalto, caminos y puentes, alijos animados de losetas, grietas térmicas de todo el mapa y cuatro vigilantes de obsidiana. La fragua del poblado es decorativa; la [herrería opcional](fire-workshop.md) sigue siendo un reto separado. [Navegación](fire-lands-navigation.md). | Recoger losetas, elegir cruces y escapar de los guardianes hasta el volcán; sin contador de grietas ni requisito de sellado. |
| Interior del volcán | Tramo lateral de plataformas, bolas de lava desde arriba y abajo sin aviso, obstáculo empujable, tótems de control y desafío final. | Recuperar el fragmento de fuego. La cinemática lo encaja en el portador y el portal del exterior permite viajar al Desierto. |
| Desierto de Mil Soles | Exterior con escorpiones, templo, tienda, alfombra y laberinto con [tótem de energía en la entrada](desert-dangers-and-totem.md). El fragmento habilita la salida. | El Mar Esmeralda. |
| Mar Esmeralda | [Orilla y construcción de la balsa](emerald-shore.md), [travesía marítima](emerald-voyage.md) de 5120 × 3840 con viento, arrecifes, remolinos, serpientes, refugios, boyas con luz al alcanzarlas y dos sellos de marea. | Los dos sellos son llaves, no fragmentos. Abren el Santuario de las Mareas. |
| Santuario de las Mareas | [Interior habitado y mural deslizante de imagen 4 × 4](emerald-sanctuary.md), dificultad intermedia; sin cronómetro. | Recuperar el único fragmento del Mar Esmeralda. Volver a la balsa y cruzar el último temporal hasta la bruma. |
| La Isla Perdida | [Playas, selva, laguna, poblado y Gran Cascada](lost-island.md); combate animado con machete, maleza que rebrota y desprendimientos en la cascada. | Obtener el prisma, resolver el reto de dos rayos del Templo de la Luz y recoger el fragmento. |
| Regreso por Mar Esmeralda | Travesía independiente de noroeste a sudeste tras obtener el fragmento insular. | Atracar en la costa y viajar por el mapa a Las Montañas Heladas. |
| Las Montañas Heladas | [Siete plataformas de subida, caña e iglú, siete plataformas de descenso y saltos de precisión](frozen-mountains.md). | Pescar cinco peces, colocar el quinto fragmento y descender hacia el Bosque Oscuro. |
| El Bosque Oscuro | [Exploración con lámpara, pantano, cuatro cuevas y el sendero del gran guardián](dark-forest.md). | Recordar los cuatro tramos de losas al aire libre, recuperar el sexto fragmento y llegar a la salida del bosque. |
| El Río de los Cocodrilos | [Veinte pantallas de nado, orillas, cascada y galería del espíritu](crocodile-river.md). | Reunir tres escamas tras la cascada, recuperar el séptimo fragmento y volver al mapa. |
| Resto de mundos / Castillo | Hay arte para el fragmento de las ruinas; disponer de arte no equivale a disponer de un mundo jugable. | Diseñar rutas y retos antes de conectarlos al flujo de juego. |

**La Aldea y el entrenamiento son prólogos jugables**, no fragmentos adicionales. Los rótulos del menú de desarrollo agrupan pantallas y no son posiciones del portador. Los ocho motivos dibujados en la joya representan fuego, bosque, mar, desierto, ruinas, cocodrilos, isla y hielo; ese inventario de arte no fija por sí solo el orden futuro del mapa.

## Controles de referencia

| Acción | Teclado | Táctil |
| --- | --- | --- |
| Explorar | Flechas en exteriores e interiores. | Cruceta cuando la escena usa los controles comunes. |
| Rayo | Espacio en las escenas que lo ofrecen (p. ej., entrenamiento, Aldea, Desierto exterior). | Botón de acción. |
| Entrenamiento: empujar / saltar | Avanzar contra el bloque / Mayús (Shift). | Cruceta hacia el bloque / botón de salto. |
| Cofres, conversaciones y fragmentos | Acción contextual, normalmente Espacio; algunos diálogos aceptan también Intro. | Botón de acción o pulsación según el aviso de la escena. |
| Grietas y cofres de Fuego | Espacio interactúa con arcones y entradas o coloca losetas. M alterna la vista general. | Botón de acción. |
| Plataformas del volcán | Flechas izquierda/derecha o A/D; Espacio, ↑ o W para saltar; empuje al avanzar contra el bloque; Escape para salir. | Controles laterales y botón de salto. |
| Mar Esmeralda: navegar / mapa / vela | Flechas o WASD / M / V; Espacio para atracar y actuar. | Cruceta, botón mapa, vela y acción. |
| Santuario: mural deslizante | Espacio para abrir; flechas mueven el hueco, clic en pieza adyacente. | Toque en pieza adyacente; botones numerar, reiniciar y cerrar. |
| Isla: explorar y actuar | Flechas / acción contextual (Espacio), también para esgrimir el machete; empujar avanzando. | Cruceta y acción. |
| Templo de la Luz | Flechas para elegir espejo, Espacio para girarlo, Escape para salir. | Tocar espejo; botones de pista, reinicio, recogida y regreso. |
| Portador | J en escenas con el HUD común cuando está disponible; Escape o J para cerrar. | Tocar el centro de la barra superior; botón «Volver a la aventura» para cerrar. |
| Menú de prueba | Acceso reservado (no visible en HUD); Escape para volver. | Una vez abierto, deslizamiento por la lista y toque al soltar. |

Espacio **no es una acción global**: su significado depende de la escena. Las indicaciones que aparecen en pantalla prevalecen para acciones concretas.

## Punto de entrada para revisar Fuego

1. Desde la intro, elige personaje y abre el acceso reservado al menú técnico.
2. Desplázate a «Las Tierras del Fuego» y elige «Entrada a Las Tierras del Fuego» para probar todo el exterior, o «Interior del volcán (prueba del desafío)» para probar el tramo lateral aisladamente.
3. Para comprobar la historia real, sigue la salida de La Aldea y completa Fuego sin usar el atajo. El menú es solo una herramienta de pruebas.

## Documentos activos

- [Guía de desarrollo](guia-desarrollo.md): arquitectura, escenas, arte, progreso, pruebas y despliegue.
- [Monedero de la aventura](coin-wallet.md): saldo acumulado, cobros, gastos y pruebas entre pantallas.
- [Campamento de aventureros](training-adventurer-camp.md): disposición, mecánicas y progresión de la nueva zona de entrenamiento.
- [Navegación de Tierras del Fuego](fire-lands-navigation.md): mapa base, superficies, casas, objetos y comprobaciones espaciales.
- [Herrería de la cantera](fire-workshop.md): interior, reto de placas y dos losetas adicionales.
- [La Fragua del Volcán](fire-volcano.md): recorrido lateral, física, zonas, refugios y prueba reproducible.
- [Estándar de navegación](grid-navigation-standard.md): zonas positivas, pies y entradas.
- [Colisiones de interiores](interior-grid-collisions.md).
- [Muros del laberinto del Desierto](desert-maze-walls.md): texturas modulares y lanzadores sin cambios de jugabilidad.
- [Plano del laberinto](maze-current-labelled.svg) ([sin etiquetas](maze-current.svg)): referencia regenerable desde el código.
- [Estándar de animación](21-estandar-animacion-personajes.md): identidad estable, transparencia y colisión independiente del arte. La guía actual añade las convenciones del volcán y las variantes WebP.

## Archivo de diseño

Estos documentos conservan por qué se tomaron decisiones previas. Algunas rutas, nombres de escena, medidas y capacidades han cambiado; no se deben copiar literalmente sin contrastar con la [guía actual](guia-desarrollo.md) y el código:

- **Concepto inicial:** [historia](01-concepto-general.md), [personajes](02-personajes.md), [controles](03-controles.md), [arquitectura](05-arquitectura-tecnica.md), [Pages](06-despliegue-github-pages.md).
- **Presentación y animación:** [selección](06-pantalla-seleccion.md), [identidad](07-identidad-visual-y-controles-tactiles.md), [táctil](08-controles-tactiles.md), [Tiana](09-tiana-sprite-in-game.md), [Lupe](10-lupe-sprite-in-game.md), [intro](11-intro-inicial.md).
- **HUD y progresión iniciales:** [HUD](12-hud-y-sistemas-base.md), [Game Over](13-game-over.md), [disposición del HUD](15-hud-layout.md).
- **Entrenamiento:** [objetivos](04-area-entrenamiento.md), [zigzag](14-zigzag-entrenamiento.md), [escala](16-escala-visual-y-grid.md), [plano](17-plano-grid-zona-entrenamiento.md), [suelos](18-refinado-suelos-entrenamiento.md), [distribución](19-distribucion-suelos-grid.md), [cofres y portal](20-progreso-cabanas-y-portal.md), [cabañas](23-interiores-cabanas-entrenamiento.md).
- **Arte e historia jugable:** [láminas de interiores](22-estandar-laminas-assets-interior.md), [transición y estándar jugable](23-flujo-transicion-menu-dev-aldea-y-estandar-jugable.md), [vecinos y cabañas de La Aldea](24-aldea-npcs-y-cabanas.md).

Se conservan los números repetidos `06` y `23` para no romper enlaces. Para un documento nuevo, usa un nombre descriptivo. Actualiza el índice solo si cambia el estado general; deja las coordenadas, reglas y detalles en el documento del sistema o mundo correspondiente.

- [Orilla del Mar Esmeralda](emerald-shore.md): recolección y seis fases de balsa.
- [Travesía marítima](emerald-voyage.md): controles, corrientes, sellos, refugios y salida.
- [Santuario de las Mareas](emerald-sanctuary.md): custodios, mural deslizante y entrega de la joya.
- [La Isla Perdida](lost-island.md): recorrido, arte, templo, cuarto fragmento y regreso por el mar.

### Vidas de la aventura

Tres vidas compartidas por todos los mundos, con corazón dorado y número en el
HUD. Perder toda la energía cuesta una vida y repone la energía al 100 % en un
punto seguro, sin perder el botín ni los fragmentos. Tras la última vida se
aplica el Game Over de los tótems; el nuevo intento parte con tres.
Los corazones ocultos (Fuego, Isla, Montañas y Río) recuperan una, solo una vez
por aventura, y no se consumen al máximo. Los intentos de las losas no son
vidas. Los objetos que siguen en uso se ven junto al HUD; solo llevan número
si hay más de una unidad.
