# Navegación — Las Tierras del Fuego

La ilustración definitiva es `public/assets/world/fire-lands-world-01.webp` (4096 × 3072). Se conserva sin modificar. El mapa de paso positivo se ha trazado sobre sus superficies superiores, en coordenadas proporcionales 1400 × 1050, en `src/fireLandsNavigation.ts`.

- Partida en C2F68, como antes. La autoridad de navegación sigue siendo el punto entre los pies (+20 px respecto al sprite), conforme al estándar del proyecto.
- Se puede recorrer el sendero de entrada y las seis plataformas comunicadas por los seis puentes, incluyendo la plataforma del portal. Los puentes admiten el paso sobre el tablero y no sobre los laterales.
- Lava, paredes verticales, precipicios, rocas que sobresalen y pequeñas islas sin conexión quedan bloqueados por defecto. Los límites están ligeramente dentro de los bordes visibles.
- El movimiento se comprueba por ejes en pasos de hasta 3 px físicos; la cuadrícula de 32 px ya no restringe el movimiento. El daño no usa celdas: la máscara se genera a partir del escaneo de los píxeles de lava incandescente de toda la ilustración, restringido al terreno transitable y con exclusiones para distinguir caminos/arquitectura dorada. Una loseta protege solo el pequeño rombo que se ve en pantalla, no apaga el resto de la grieta ni habilita terreno fuera de la zona transitable.
- La capa visual con cuadrícula, coordenadas y colores se elimina de la escena. La tecla M sigue alternando el mapa completo y la cámara de seguimiento. El arte base permanece intacto. Los indicadores y controles de la aventura se dibujan en una cámara de interfaz independiente.

Pruebas: `node scripts/test-fire-lands-navigation.mjs` (Node 24) comprueba puntos de paso/obstáculos y la conectividad entre entrada, puentes y portal. `npm run build` comprueba TypeScript y empaquetado. El último pase jugable queda a criterio de los creadores.

## Primer poblado de roca

Cuatro sprites exteriores independientes de viviendas volcánicas aprobadas para probar, con transparencia WebP, situados en la plataforma suroeste (la primera al cruzar el puente de entrada). La composición, a escala del personaje de 64 px, deja un espacio central y ambos puentes libres. Las posiciones y huellas están en `FIRE_LANDS_HOUSES` en `src/fireLandsNavigation.ts`; los sprites viven en `public/assets/world/fire-lands/houses/`. Las huellas de las bases bloquean el punto de pies; la profundidad de dibujo se ordena por el borde inferior de cada casa para permitir pasar detrás. Las cuatro casas de este poblado principal siguen siendo decorativas; la casa-taller de la cantera es accesible (primera plataforma custodiada por un guardián). No se modifica la ilustración original del mapa.

## Aldeanos de roca volcánica

Cuatro NPCs pacíficos: anciano, artesana, constructor y joven explorador; aparecen junto a las cuatro casas. Cada uno cuenta con una tira WebP transparente de cuatro fotogramas (frontal, lateral A, espalda y lateral B), escala individual y velocidad de paseo menor que la del jugador. Miran en la dirección del movimiento, alternan los fotogramas de marcha lateral y los pasos frontales y traseros de las tiras de marcha vertical. No tienen todavía diálogos, colisión con el jugador, botones de interacción ni efectos sobre su progreso.

La red de paseo en `FIRE_VILLAGER_NODES` y `FIRE_VILLAGER_EDGES` se limita al interior del poblado principal. Los NPCs eligen recorridos y pausas, sin teletransportarse. Se comprueba cada tramo contra la superficie transitable y las grietas activas; no hay cuadrícula visible. `src/fireLandsVillagers.ts` contiene el controlador y los activos se encuentran en `public/assets/world/fire-lands/villagers/`.

## Objetos aprobados para el mundo

Catálogo de cinco sprites exteriores (banco de basalto, herrería, vasija, barril y árbol volcánico), con tamaños y huellas básicas en `FIRE_LANDS_PROP_TYPES`. Los WebP transparentes están guardados en `public/assets/world/fire-lands/props/` y se cargan en FireLandsScene. Para ubicarlos, añadir cada instancia a `FIRE_LANDS_PROPS` con tipo y coordenadas de base; la capa de profundidad y las huellas usan la misma autoridad entre pies. Las ubicaciones se distribuyen en poblado, cantera, atalaya y refugio. El cofre de obsidiana se guarda aparte en `public/assets/world/fire-lands/interiors/obsidian-chest.webp`; no se presenta en el exterior y queda reservado para futuros interiores. Se añaden arcenes de basalto y arcones de suministros independientes del cofre de interiores.

### Marcha vertical de los aldeanos

Se añaden tiras independientes `*-vertical.webp` (tres fotogramas por NPC: paso frontal izquierdo/derecho y paso trasero). La marcha frontal alterna los dos pasos con el fotograma de reposo; la trasera alterna el paso y su reflejo con el reposo trasero. Las extremidades se mueven y los pies se mantienen anclados al suelo, sin balanceo vertical artificial. El movimiento lateral, rutas, tamaños y lógica de juego no cambian.

## El reto de supervivencia y la Cámara del Fuego

El exterior es una aventura completa encima del mismo fondo fijo. Flechas
o cruceta para andar; **Espacio** o botón de acción táctil para abrir
suministros, descansar, colocar una loseta o cruzar una entrada. **M** o
**MAPA** muestra al jugador, los arcones sin abrir, las losetas colocadas,
el volcán y el portal.

- El primer poblado conserva sus cuatro casas y aldeanos. Estos pasean
  por rutas de suelo frío en el poblado, sin cruzar grietas. Bancos,
  fraguas, vasijas, barriles, árboles y rocas tienen huella de paso separada.
- Seis arcones: poblado (3), cantera (3), atalaya (3), encrucijada (2),
  saliente frente a la Cámara del Fuego (2) y portal (2). Los cinco primeros
  restablecen energía y registran el
  punto de recuperación al abrirlos. Después de la apertura, cada uno concede
  una sola recarga adicional, sin gastar ese uso si ya se tiene toda la
  energía. El puesto sigue siendo seguro aun con la recarga agotada.
  El arcón del portal solo aporta dos unidades de reserva.
  Las 15 losetas exteriores se conceden una sola vez y cada loseta se anima hacia
  el contador del HUD al recogerla. El taller añade dos losetas opcionales
  al resolver su reto de tres placas (17 unidades máximas en total).
- En la plataforma de la Cámara se mantienen las grietas originales y el
  Arcón del saliente. No hay peldaños añadidos ni cambios al puente previo.
- La fragua del poblado enseña el Pulso de Fragua por 20 monedas, una vez por
  partida. Espacio o Acción proyecta una onda corta en la dirección apuntada
  y aparta a los vigilantes sin matarlos. La onda no atraviesa paredes ni
  lava; la recarga dura 2,6 s. Las interacciones cercanas tienen prioridad.
- Agotar la energía por una grieta o por un vigilante muestra Game Over, no
  una reaparición. Los arcones de descanso curan mientras estás vivo.
- La máscara de lava se genera ejecutando
  `node scripts/scan-fire-lands-lava.mjs [overlay.png]`. El algoritmo usa
  el mapa original y el suelo transitable; excluye los brillos dorados
  del puente y las escaleras del portal, no lava real. El archivo
  `src/fireLandsLavaMask.ts` almacena intervalos por fila, consultados por
  `isFireLavaCrack(x,y)`. La imagen del mapa permanece inalterada.
- El calor daña 10 puntos mientras se pisa, con intervalo mínimo de 850 ms.
  No hay una lista de siete grietas ni puntos fijos: desde suelo transitable
  se propone un tramo caliente cercano no protegido. La loseta tenue
  previsualiza su destino antes de pulsar acción. La posición se guarda
  en `FireAdventureProgress.placedTiles`, y solo el rombo real protege.
  Se descuenta una unidad y nunca se recoge; una colocación inválida no gasta.
- El puente noroeste se recorre por el tablero y entre pilares. Los ángulos
  laterales obligan a pisar el suelo; izquierda y derecha siguen la inclinación
  solo dentro del tablero y no permiten atravesar pilares. Recortes del arte
  original ordenados por profundidad ocultan al personaje al pasar detrás.
- Cuatro guardianes de obsidiana patrullan la cantera, la atalaya, la
  encrucijada y el portal. No hay guardianes en el poblado inicial ni en
  la isla de la cámara. Se mueven por suelo frío, no cruzan losetas, nunca
  persiguen fuera de su territorio ni en refugios: el jugador puede escapar
  sin combatir. Se mantienen los 15 puntos de daño por contacto, 1,5 s de
  espera entre ataques y persecuciones de 3,2 s como máximo.
- La Cámara del Fuego se abre al llegar físicamente a su entrada.
  No existe contador de grietas tapadas ni mínimo de losetas gastadas.
  Si se agota la energía, el jugador vuelve al refugio conocido o al
  inicio, conserva arcones abiertos, inventario y losetas; los guardianes
  reinician sus patrullas. El progreso se conserva al salir y volver en
  la misma aventura; no se guarda tras recargar el navegador.
- Tras recuperar el fragmento, el portal del noreste permite continuar
  hacia el mapa del Desierto.

Datos en `src/fireLandsAdventure.ts`, máscara en `src/fireLandsLavaMask.ts`,
escena en `src/scenes/FireLandsScene.ts`, guardianes en
`src/fireLandsGuardianBehavior.ts` / `src/fireLandsGuardian.ts`.
Verificación: `node scripts/test-fire-lands-navigation.mjs`,
`node scripts/test-fire-lands-adventure.mjs` y
`node scripts/test-fire-lands-guardian.mjs`.

### Ajuste de escala de los bancos de basalto

Los cuatro bancos mantienen su emplazamiento y anclaje, pero pasan de
35 × 21 a 19 × 11,4 unidades de referencia (54 % del tamaño visual previo),
con base de colisión ajustada de 29 × 10 a 16 × 5,5. Se regenera la máscara
de lava para que el suelo antes oculto por el banco conserve sus peligros
reales; las rutas, guardianes y provisiones no cambian.

## Diagnóstico visual del daño del suelo

Pulsa **G** o toca **DAÑO · G** para activar y desactivar la capa magenta. Está apagada al entrar y se puede combinar con **M** o **MAPA · M** para ver la isla completa. El punto turquesa marca los pies del personaje (las coordenadas de la leyenda son las de la ilustración de referencia). La leyenda evalúa el daño en ese punto con la misma función que usa el juego. La capa muestra la máscara de lava activa y resta el rombo de cada loseta colocada; solo el suavizado visual del borde puede diferir en una fracción de píxel.

Esta vista no altera el daño, las colisiones ni el inventario: el daño de contacto de los guardianes no se dibuja y se anuncia por separado. La máscara base se obtiene por color sobre la ilustración, con una expansión de un píxel alrededor del núcleo caliente y detección de brillo tenue hasta dos píxeles. Antes de las correcciones manuales, 8.585 de las 34.785 celdas calientes procedían de ese margen de detección, por lo que algunas zonas de roca contiguas a una grieta se ven menos rojas pero queman. También importa dónde están los pies, no dónde se dibuja el centro del personaje. La capa permite separar ambos efectos y reportar ubicaciones concretas.

Para generar una imagen completa a partir de la máscara instalada, sin recalcularla y sin incluir losetas de una partida:

```bash
node scripts/export-fire-lands-damage.mjs /tmp/arkanis-mapa-dano.png
```

### Corrección manual de falsos positivos (18/12/2026)

Manel marcó cinco zonas en la exportación magenta: pilar de entrada, dos piedras del poblado, una piedra de la plataforma central y el desembarco del puente vertical (dos manchas). El escáner conserva cinco exclusiones elípticas puntuales, aplicadas al final de la expansión de calor para evitar que se regeneren. Se eliminan 197 muestras de seis componentes aislados; el resto de la máscara permanece idéntico. La ilustración, el paso, los guardianes y las losetas no cambian. Las pruebas cubren todos los píxeles de los seis rectángulos originales.
