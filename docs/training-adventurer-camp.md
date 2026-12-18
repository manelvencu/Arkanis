# Zona de entrenamiento · Campamento de aventureros

Se conserva la explanada pintada, las tres cabañas, las diez vasijas y
diecisiete monedas. Las puertas de cabaña se atraviesan avanzando hacia arriba
y sus cofres mantienen su registro anterior. Monedas y lecturas son
opcionales y **no** abren el paso a La Aldea.

## Cuatro pruebas

| Runa | Acción |
| --- | --- |
| Destreza | En el oeste, pisa las ocho piedras rúnicas en el orden en que se iluminan. Las zarzas dañan; salirse del circuito antes de terminar reinicia únicamente su secuencia. |
| Magia | Apunta con la última dirección de movimiento y dispara con Espacio o ✦. Rompe las diez vasijas del campo de tiro. |
| Fuerza | En el recinto inferior derecho, camina contra el bloque de piedra hasta llevarlo a la placa. Se abre la verja y aparece la moneda de recompensa detrás; recogerla concede la runa. R o «Recolocar bloque» recupera la posición inicial antes de abrir la verja. |
| Salto | En la explanada superior derecha, usa Shift o el botón ↑ SALTO. Cruza el tronco por encima y aterriza al otro lado. Saltar al lado, rodear el tronco o no despegar lo suficiente no concede la runa. |

El arco muestra una runa luminosa por prueba completada. Con las cuatro
encendidas, cruza el centro hacia arriba para ir al mapa y después a La Aldea.
Se trasladan la energía y las monedas obtenidas.

## Implementación y pruebas

- `src/trainingTrialLayout.ts`: trazado, huellas, progresión de destreza,
  control de runas y altura de salto, en píxeles lógicos del mapa 1440 × 900.
- `src/scenes/TrainingScene.ts`: controla la escena, cámara y representaciones
  de los retos. Las colisiones y la sombra usan las coordenadas de los pies;
  el salto desplaza visualmente el personaje sin desanclar su posición de
  suelo. Solo se puede cruzar la huella sólida del tronco a altura suficiente.
- `public/assets/training/ze-*.webp`: zarzas, bloque, placa, verja abierta y
  cerrada, tronco a media escala, arco y piedra rúnica. Los títulos sobre el terreno se han retirado; se conserva la ayuda contextual inferior. Las poses cenitales están en
  `public/assets/characters/<id>/training-actions/`.
- Se conserva una sola instancia de la ZE al visitar una cabaña; una nueva
  aventura o un reinicio de la ZE inicia las cuatro pruebas de nuevo.
- `npm test`: valida las bases de los cuatro retos y los recursos de la ZE;
  la comprobación de teclado y jugabilidad de cada reto se hace también en
  navegador.
