# Las Montañas Heladas

## Progresión

1. Llegada desde el Mar Esmeralda. Al llegar al sendero, la cámara deja de
   seguir al héroe; los pasos, el tamaño y la niebla conducen al arco.
2. Ascenso lateral por bosque nevado y cornisas. La nieve agarra; el hielo
   conserva inercia. Las ráfagas avisan visualmente y los refugios de roca
   permiten esperar. Se puede saltar, empujar troncos y subir por cuerdas y
   escaleras. Osos y pingüinos se pueden esquivar.
3. Las tres piezas de la caña se encuentran durante el recorrido: vara,
   sedal y anzuelo. Se ensamblan junto al iglú. Los pingüinos de la terraza
   defienden ese tramo, no forman parte del puzle.
4. Pesca dentro del iglú: Acción lanza el sedal; se pulsa de nuevo cuando
   el flotador se hunde. Mantener Acción recoge si el pez no está tirando.
   Hay que soltar durante los tirones y volver a recoger después. La pausa
   excesiva suelta al pez; forzar continuamente rompe el sedal. La pérdida
   de un pez no quita las capturas anteriores. Se requieren cinco capturas.
5. Se recoge el fragmento de forma explícita. La animación lo coloca en la
   casilla original del hielo (fragmento 8 del arte, quinto en la ruta),
   sin otorgar fragmentos de mundos anteriores ni cambiar el monedero.
6. La pendiente de la otra ladera conduce a una garganta y a la transición
   en el mapa de Arkanis. El destino se presenta como Bosque Oscuro, aún
   sin un nuevo mundo jugable.

## Código y comprobaciones

- `FrozenMountainsArrivalScene` → `FrozenMountainsScene` →
  `FrozenFishingScene` → `FrozenJewelRevealScene` →
  `FrozenMountainsScene` → `WorldMapScene` (`afterFrozen`).
- `frozenFishing.ts`: reglas puras de picada, recogida, tensión y captura.
- Los objetos, los peces y los puntos de control se conservan durante la
  partida; iniciar una aventura nueva restablece los estados.
- `test-frozen-fishing.mjs`: cinco capturas de dificultad creciente, fallos
  de enganche, pausa excesiva, sedal roto y conservación del contador.
- `test-island-jewel-progress.mjs`: las 32 combinaciones de los cinco
  fragmentos jugables, cobro único y conservación de monedas y energía.
