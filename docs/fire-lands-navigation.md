# Navegación — Las Tierras del Fuego

La ilustración definitiva es `public/assets/world/fire-lands-world-01.webp` (4096 × 3072). Se conserva sin modificar. El mapa de paso positivo se ha trazado sobre sus superficies superiores, en coordenadas proporcionales 1400 × 1050, en `src/fireLandsNavigation.ts`.

- Partida en C2F68, como antes. La autoridad de navegación sigue siendo el punto entre los pies (+20 px respecto al sprite), conforme al estándar del proyecto.
- Se puede recorrer el sendero de entrada y las seis plataformas comunicadas por los seis puentes, incluyendo la plataforma del portal. Los puentes admiten el paso sobre el tablero y no sobre los laterales.
- Lava, paredes verticales, precipicios, rocas que sobresalen y pequeñas islas sin conexión quedan bloqueados por defecto. Los límites están ligeramente dentro de los bordes visibles.
- El movimiento se comprueba por ejes en pasos de hasta 3 px físicos; la cuadrícula de 32 px ya no restringe el movimiento. Se conserva solo para localizar las casillas de daño existentes de 10 y 20 puntos, siempre subordinadas a la nueva superficie segura. Una antigua casilla peligrosa situada fuera del suelo no permite caminar sobre el precipicio.
- La capa visual con cuadrícula, coordenadas y colores se elimina de la escena. La tecla M sigue alternando el mapa completo y la cámara de seguimiento. No se toca el arte, el progreso, el HUD común ni la lógica de transición.

Pruebas: `node scripts/test-fire-lands-navigation.mjs` (Node 24) comprueba puntos de paso/obstáculos y la conectividad entre entrada, puentes y portal. `npm run build` comprueba TypeScript y empaquetado. Queda la validación visual/jugable del recorrido por los creadores antes de introducir enemigos y retos.

## Primer poblado de roca

Cuatro sprites exteriores independientes de viviendas volcánicas aprobadas para probar, con transparencia WebP, situados en la plataforma suroeste (la primera al cruzar el puente de entrada). La composición, a escala del personaje de 64 px, deja un espacio central y ambos puentes libres. Las posiciones y huellas están en `FIRE_LANDS_HOUSES` en `src/fireLandsNavigation.ts`; los sprites viven en `public/assets/world/fire-lands/houses/`. Las huellas de las bases bloquean el punto de pies; la profundidad de dibujo se ordena por el borde inferior de cada casa para permitir pasar detrás. Los exteriores no tienen todavía interiores ni interacción con las puertas. No se modifica la ilustración original del mapa.

## Aldeanos de roca volcánica

Cuatro NPCs pacíficos: anciano, artesana, constructor y joven explorador; aparecen junto a las cuatro casas. Cada uno cuenta con una tira WebP transparente de cuatro fotogramas (frontal, lateral A, espalda y lateral B), escala individual y velocidad de paseo menor que la del jugador. Miran en la dirección del movimiento, alternan los fotogramas de marcha lateral y tienen un pequeño balanceo al caminar verticalmente. No tienen todavía diálogos, colisión con el jugador, botones de interacción ni efectos sobre su progreso.

La red de paseo en `FIRE_VILLAGER_NODES` y `FIRE_VILLAGER_EDGES` conecta el poblado con el resto de las plataformas. Los NPCs eligen recorridos y pausas, sin teletransportarse. Se comprueba cada tramo contra la superficie transitable y las casillas de daño existentes; no hay cuadrícula visible. `src/fireLandsVillagers.ts` contiene el controlador y los activos se encuentran en `public/assets/world/fire-lands/villagers/`.

## Objetos aprobados para el mundo

Catálogo de cinco sprites exteriores (banco de basalto, herrería, vasija, barril y árbol volcánico), con tamaños y huellas básicas en `FIRE_LANDS_PROP_TYPES`. Los WebP transparentes están guardados en `public/assets/world/fire-lands/props/` y se cargan en FireLandsScene. Para ubicarlos, añadir cada instancia a `FIRE_LANDS_PROPS` con tipo y coordenadas de base; la capa de profundidad y las huellas usan la misma autoridad entre pies. **Sin ubicaciones todavía**, a la espera de la decisión de los creadores. El cofre de obsidiana se guarda aparte en `public/assets/world/fire-lands/interiors/obsidian-chest.webp`; no se presenta en el exterior y queda reservado para futuros interiores. Las grietas y su posible objeto de protección todavía no se modifican.

### Marcha vertical de los aldeanos

Se añaden tiras independientes `*-vertical.webp` (tres fotogramas por NPC: paso frontal izquierdo/derecho y paso trasero). La marcha frontal alterna los dos pasos con el fotograma de reposo; la trasera alterna el paso y su reflejo con el reposo trasero. Las extremidades se mueven y los pies se mantienen anclados al suelo, sin balanceo vertical artificial. El movimiento lateral, rutas, tamaños y lógica de juego no cambian.
