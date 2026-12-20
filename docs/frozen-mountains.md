# Las Montañas Heladas

## Progresión

1. Llegada desde el Mar Esmeralda. Al llegar al sendero, la cámara deja de
   seguir al héroe; los pasos, el tamaño y la niebla conducen al arco.
2. La subida tiene siete tramos laterales largos. Cada tramo presenta un
   reto distinto y cada uno mide al menos dos anchuras de cámara.
3. La vara, el sedal y el anzuelo se encuentran antes de la cumbre. La
   caña se monta en la entrada del iglú con Acción; se pulsa otra vez
   para entrar. El tramo de bajada queda cerrado hasta recoger el fragmento.
4. Pesca dentro del iglú: Acción lanza el sedal; se pulsa de nuevo cuando
   el flotador se hunde. Mantener Acción recoge si el pez no está tirando.
   Hay que soltar durante los tirones y volver a recoger después. La pausa
   excesiva suelta al pez; forzar continuamente rompe el sedal. La pérdida
   de un pez no quita las capturas anteriores. Se requieren cinco capturas.
5. Se recoge el fragmento de forma explícita. La animación lo coloca en la
   casilla original del hielo (fragmento 8 del arte, quinto en la ruta),
   sin otorgar fragmentos de mundos anteriores ni cambiar el monedero.
6. La otra ladera tiene siete tramos de descenso, de nuevo con un reto
   por tramo. Los refugios y puntos de control permiten reintentar un tramo
   sin repetir la pesca ni perder los fragmentos.

## Arte del fragmento

La recogida del hielo reutiliza `trozo-hielo-arkanis.png`, la pieza original
dibujada sobre el lienzo maestro de la joya. `jewelShardArt.ts` enmarca el
área visible sin deformarla; la cinemática muestra la pieza ampliada antes
de animarla hacia su posición. Fuego, Desierto, Mar e Isla comparten este
tratamiento en sus cinemáticas. Las composiciones del portajoyas no cambian.

## Código y comprobaciones

- `FrozenMountainsArrivalScene` → `FrozenMountainsScene` →
  `FrozenFishingScene` → `FrozenJewelRevealScene` →
  `FrozenMountainsScene` → `WorldMapScene` (`afterFrozen`).
- `frozenMountainCourse.ts` y `test-frozen-mountains.mjs`: geometría, recorrido,
  controles, peligros y puntos de control.
- `frozenFishing.ts`: reglas puras de picada, recogida, tensión y captura.
- Los objetos, los peces y los puntos de control se conservan durante la
  partida; iniciar una aventura nueva restablece los estados.
- `test-frozen-fishing.mjs`: cinco capturas de dificultad creciente, fallos
  de enganche, pausa excesiva, sedal roto y conservación del contador.
- `test-island-jewel-progress.mjs`: las 32 combinaciones de los cinco
  fragmentos jugables, cobro único y conservación de monedas y energía.

## Retos en orden

- **Subida:** abetos y primeras placas de hielo (vara); cornisa de
  ráfagas; barranco con puente de tronco (sedal); pared con escalera
  rota y cuerda lateral; territorio del oso y desvío de refugio
  (anzuelo); lago de hielo fino; terraza del iglú con pingüinos y
  bolas de nieve. Se mantiene la pesca de cinco peces.
- **Bajada:** tobogán de dos carriles; galería de carámbanos con
  aviso visual; puente colgante; galería con ruta segura y atajo
  de monedas; ladera con oleadas de nieve y refugios; estrecho del
  oso; arroyo del deshielo y salida al siguiente mundo.
- **Cruces de precisión:** 23 saltos nuevos. Las cornisas de viento
  enlazan rocas protegidas y placas de hielo. La terraza de pingüinos
  separa las bases de lanzamiento y ofrece repisas elevadas para
  escapar de las bolas. En los carámbanos hay que alternar bases de
  distinta altura sin correr directamente hacia la caída. En avalancha,
  tres rocas altas protegen del frente de nieve; vuelve al sendero bajo
  para avanzar entre oleadas. El oso deja de perseguir ante el primer
  precipicio; otro patrulla el tramo firme que queda al final.
- **Marcadores de pesca:** marcos dorados, esmalte azul y medallones
  de los cinco peces en lugar de cajas planas. Al enganchar se ven
  por separado el sedal recogido, su tensión (con texto de alerta) y
  la fuerza actual del pez. Estas lecturas no cambian las reglas de pesca.
- La prueba de ruta recorre los 14 tramos sin saltarse un punto de control,
  y verifica que correr sin saltar no atraviesa ninguno de los cinco
  cruces nuevos.
- Los avisos y refugios sirven para aprender el ritmo sin saltos a ciegas.
  Los botones para desplazarse, saltar y usar Acción conservan su
  funcionamiento en teclado, táctil y mando. El HUD compartido muestra
  la energía y el saldo de la partida; la caña y los peces tienen sus
  propios indicadores. El portajoyas no ocupa espacio en el HUD: se
  abre tocando el título, con J o con Start en el mando.
