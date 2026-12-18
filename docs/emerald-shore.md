# Mar Esmeralda: la orilla

Primera fase jugable del mundo de **5120 × 3840**. Allí llega el personaje tras
completar el Desierto de Mil Soles y pasar por el mapa. Para pruebas,
el menú de desarrollo ofrece **Mar Esmeralda → La orilla**. El portador,
las monedas, la energía y la identidad del personaje se conservan.

1. Recoge el hacha cerca del sendero. **Espacio** o **✦** activa la acción
   indicada en pantalla.
2. Corta las cuatro palmeras: tres golpes por tronco, muesca visible,
   caída y tocón. Cada una deja un tronco y un manojo de hojas.
3. Empuja cada tronco con las flechas o cruceta al área de montaje circular
   del arenal. Cerca de un tronco apartado, Espacio lo devuelve a un lugar
   despejado del palmeral; no aparecen duplicados ni se recuperan los
   troncos ya entregados.
4. Recoge la fibra de tres arbustos, las cuatro hojas y el mástil y remo
   recuperables junto al naufragio.
5. Con los cuatro troncos en el arenal, trenza la fibra en tres cuerdas y
   átalos. Después monta el mástil y el remo y teje la vela. Las seis
   fases usan los sprites aprobados: uno, dos y tres troncos, plataforma de
   cuatro, mástil con remo, y vela. El indicador de materiales aparece
   cuando te acercas al montaje; el resto son avisos contextuales.

La costa es una pintura estática recortada con alfa para que el agua
sea una capa separada. El límite se muestrea de ese recorte en
`src/emeraldShoreCoast.ts`; los pies, tocones, matorrales y troncos se
comprueban en coordenadas del mundo. Un mosaico pintado de agua esmeralda, acondicionado para repetirse sin
costuras, se desplaza por debajo de la orilla. La espuma intermitente y
los reflejos tienen movimiento independiente. La fase de la orilla se conserva al volver a
la escena en la misma aventura y se reinicia al elegir personaje para
una nueva. No hay guardado tras recargar el navegador.

**Embarque:** con la balsa montada, acércate y usa Espacio o ✦. El
personaje sube a la plataforma y la escena abre la travesía. No se puede
caminar directamente sobre el agua desde la playa. La navegación y sus
retos se resuelven en la escena de travesía, no en esta de montaje.

Pruebas: `node scripts/test-emerald-shore.mjs` comprueba la costa,
los puntos accesibles, cuatro rutas legales de empuje, golpes, recursos
únicos, etapas de la balsa y reinicio sin alterar el progreso exterior.
