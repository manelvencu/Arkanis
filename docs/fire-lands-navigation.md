# Navegación — Las Tierras del Fuego

La ilustración definitiva es `public/assets/world/fire-lands-world-01.webp` (4096 × 3072). Se conserva sin modificar. El mapa de paso positivo se ha trazado sobre sus superficies superiores, en coordenadas proporcionales 1400 × 1050, en `src/fireLandsNavigation.ts`.

- Partida en C2F68, como antes. La autoridad de navegación sigue siendo el punto entre los pies (+20 px respecto al sprite), conforme al estándar del proyecto.
- Se puede recorrer el sendero de entrada y las seis plataformas comunicadas por los seis puentes, incluyendo la plataforma del portal. Los puentes admiten el paso sobre el tablero y no sobre los laterales.
- Lava, paredes verticales, precipicios, rocas que sobresalen y pequeñas islas sin conexión quedan bloqueados por defecto. Los límites están ligeramente dentro de los bordes visibles.
- El movimiento se comprueba por ejes en pasos de hasta 3 px físicos; la cuadrícula de 32 px ya no restringe el movimiento. El daño no usa celdas: cada grieta jugable se traza de extremo a extremo con líneas y un radio de calor sobre el dibujo. Una loseta protege solo el pequeño rombo que se ve en pantalla, no apaga el resto de la grieta ni habilita terreno fuera de la zona transitable. Las vetas decorativas que quedan fuera de estos trazados no causan daño.
- La capa visual con cuadrícula, coordenadas y colores se elimina de la escena. La tecla M sigue alternando el mapa completo y la cámara de seguimiento. El arte base permanece intacto. Los indicadores y controles de la aventura se dibujan en una cámara de interfaz independiente.

Pruebas: `node scripts/test-fire-lands-navigation.mjs` (Node 24) comprueba puntos de paso/obstáculos y la conectividad entre entrada, puentes y portal. `npm run build` comprueba TypeScript y empaquetado. El último pase jugable queda a criterio de los creadores.

## Primer poblado de roca

Cuatro sprites exteriores independientes de viviendas volcánicas aprobadas para probar, con transparencia WebP, situados en la plataforma suroeste (la primera al cruzar el puente de entrada). La composición, a escala del personaje de 64 px, deja un espacio central y ambos puentes libres. Las posiciones y huellas están en `FIRE_LANDS_HOUSES` en `src/fireLandsNavigation.ts`; los sprites viven en `public/assets/world/fire-lands/houses/`. Las huellas de las bases bloquean el punto de pies; la profundidad de dibujo se ordena por el borde inferior de cada casa para permitir pasar detrás. Los exteriores no tienen todavía interiores ni interacción con las puertas. No se modifica la ilustración original del mapa.

## Aldeanos de roca volcánica

Cuatro NPCs pacíficos: anciano, artesana, constructor y joven explorador; aparecen junto a las cuatro casas. Cada uno cuenta con una tira WebP transparente de cuatro fotogramas (frontal, lateral A, espalda y lateral B), escala individual y velocidad de paseo menor que la del jugador. Miran en la dirección del movimiento, alternan los fotogramas de marcha lateral y los pasos frontales y traseros de las tiras de marcha vertical. No tienen todavía diálogos, colisión con el jugador, botones de interacción ni efectos sobre su progreso.

La red de paseo en `FIRE_VILLAGER_NODES` y `FIRE_VILLAGER_EDGES` se limita al poblado y sus accesos seguros. Los NPCs eligen recorridos y pausas, sin teletransportarse. Se comprueba cada tramo contra la superficie transitable y las grietas activas; no hay cuadrícula visible. `src/fireLandsVillagers.ts` contiene el controlador y los activos se encuentran en `public/assets/world/fire-lands/villagers/`.

## Objetos aprobados para el mundo

Catálogo de cinco sprites exteriores (banco de basalto, herrería, vasija, barril y árbol volcánico), con tamaños y huellas básicas en `FIRE_LANDS_PROP_TYPES`. Los WebP transparentes están guardados en `public/assets/world/fire-lands/props/` y se cargan en FireLandsScene. Para ubicarlos, añadir cada instancia a `FIRE_LANDS_PROPS` con tipo y coordenadas de base; la capa de profundidad y las huellas usan la misma autoridad entre pies. Las ubicaciones se distribuyen en poblado, cantera, atalaya y refugio. El cofre de obsidiana se guarda aparte en `public/assets/world/fire-lands/interiors/obsidian-chest.webp`; no se presenta en el exterior y queda reservado para futuros interiores. Se añaden arcenes de basalto y arcones de suministros independientes del cofre de interiores.

### Marcha vertical de los aldeanos

Se añaden tiras independientes `*-vertical.webp` (tres fotogramas por NPC: paso frontal izquierdo/derecho y paso trasero). La marcha frontal alterna los dos pasos con el fotograma de reposo; la trasera alterna el paso y su reflejo con el reposo trasero. Las extremidades se mueven y los pies se mantienen anclados al suelo, sin balanceo vertical artificial. El movimiento lateral, rutas, tamaños y lógica de juego no cambian.

## La Cámara del Fuego

El exterior es una aventura completa encima del mismo fondo fijo. Flechas
o cruceta para andar; **Espacio** o el botón táctil de acción para abrir
suministros, descansar, colocar una loseta o cruzar una entrada. **M** o el
botón **MAPA** muestra el mapa local con el jugador, arcones sin abrir,
grietas sin loseta, pasos protegidos, el volcán y el portal.

- El primer poblado conserva sus cuatro casas y aldeanos. Se añaden
  un patio de trabajo, la cantera con talleres, la atalaya y el refugio.
  Bancos, fraguas, vasijas, barriles, árboles y rocas tienen una huella
  de paso separada de su imagen; una prueba recorre los 20 tramos de
  los aldeanos sin chocar con ellas ni con grietas.
- Los tres arcones de paso tienen **3 + 2 + 2** losetas. Un arcón de
  reserva junto al portal guarda **1** más. Cada arcón paga una sola vez.
  Los tres primeros son refugios que restauran energía y registran el
  punto de recuperación; la reserva no es un refugio.
- Hay siete grietas completas trazadas sobre la lava pintada; la ilustración
  original hace visible el peligro sin añadir líneas encima. Queman si se pisan
  fuera de una loseta (10 puntos, con un intervalo mínimo de 850 ms).
  El rombo de la loseta es el único paso protegido y conserva calientes
  los tramos laterales. Solo consume una unidad al colocarla y no se recoge.
- El puente noroeste se recorre por el tablero y entre pilares. Los ángulos
  laterales obligan a pisar el suelo; izquierda y derecha siguen la inclinación
  solo dentro del tablero y no permiten atravesar pilares. Recortes del arte
  original ordenados por profundidad ocultan al personaje al pasar detrás.
  Una grieta visible cruza el acceso a la cámara: su loseta abre el único paso
  sin quemarse desde el puente.
- La puerta de la Cámara del Fuego, en el volcán del noroeste, pide los
  siete sellos en cualquier orden. Sin losetas no hay gasto. Si se agota
  la energía, el jugador vuelve al refugio conocido o al punto de inicio,
  manteniendo inventario, arcones abiertos y sellos. El progreso se conserva
  al salir y volver al exterior en la misma aventura; no se guarda tras
  recargar el navegador. Elegir personaje en una nueva partida lo reinicia.
- Tras recuperar el fragmento, el portal del noreste permite continuar
  hacia el mapa del Desierto.

Datos de diseño y reglas puras en `src/fireLandsAdventure.ts`; escena en
`src/scenes/FireLandsScene.ts`. Verificación:
`node scripts/test-fire-lands-navigation.mjs` y
`node scripts/test-fire-lands-adventure.mjs`.

## Pulido y nuevos peligros (18/12/2026)

Los arcones se dibujan al 80 % del tamaño original. En la primera apertura se
animan tantas losetas como unidades concedidas, desde el cofre hasta el marcador
del HUD; el contador representa el inventario real y la animación no genera
unidades adicionales ni se repite al descansar.

El guardián de obsidiana patrulla un territorio limitado de la cantera, fuera
del área de los aldeanos y de los refugios. Persigue a menor velocidad que el
protagonista durante un máximo de 3,2 s y quita 15 puntos de energía por golpe,
con un intervalo propio de 1,5 s y la protección breve compartida del héroe.
Si se abandona su territorio, se aleja o agota su persecución, vuelve a su ruta.
No hay que combatirlo ni matar a ningún aldeano. Sus patas se animan con dos
pasadas alternadas delante y detrás; evita las huellas sólidas y el calor. El
mapa y la recuperación detienen su movimiento; al reaparecer el jugador se
reinicia la patrulla. Código: `fireLandsGuardianBehavior.ts`,
`fireLandsGuardian.ts`; validación: `scripts/test-fire-lands-guardian.mjs`.
