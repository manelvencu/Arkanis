# Game Over

## Asset

La imagen oficial de Game Over está almacenada en:

`public/assets/ui/game-over.png`

Es el recurso visual central de la pantalla de muerte.

## Comportamiento implementado

Cuando la energía del personaje llega a 0, la escena activa de entrenamiento, Tierras del Fuego, Cámara del Fuego, Desierto de Mil Soles, su laberinto o Isla Perdida se pausa y se lanza una escena superpuesta de Game Over. El escenario queda visible detrás con una capa oscura y la imagen `GAME OVER` aparece centrada en la cámara.

Mientras permanece visible, la imagen principal combina una oscilación suave de escala, posición vertical y opacidad con una segunda copia tintada en tonos cálidos para crear un efecto de flameo/pulsación.

La pantalla permanece visible hasta que ocurra una de estas condiciones:

- transcurran 60 segundos;
- el jugador pulse la barra espaciadora (Acción en el mando);
- el jugador toque la pantalla.

## Tótems de guardado

- Un tótem especial se activa con Acción/Espacio. El último activado pasa a ser el lugar de reaparición de esa partida. Los normales, incluidos los de la Cámara y el Tótem del Sol del laberinto, no reemplazan este punto.
- Actualmente hay dos: uno en una cabaña de Tierras del Fuego y otro en un rincón apartado de La Isla Perdida. El enlace del Bosque Oscuro queda reservado para cuando ese mundo sea jugable.
- Al levantarse se conserva el personaje y se recupera el 100 % de energía. Se pierden **todas** las monedas y objetos, incluso los comprados. Las monedas y los objetos del escenario se pueden obtener otra vez; se conservan el portajoyas y solo los fragmentos que ya estaban en él al activar el último tótem. Los posteriores vuelven a su mundo y hay que conseguirlos otra vez.
- Sin un tótem activado se vuelve a la Zona de Entrenamiento con una partida nueva. Empezar una aventura nueva desde la selección de personaje tampoco arrastra un tótem de otra sesión. Este mecanismo no guarda una partida si se cierra o recarga el navegador.
- El Mar Esmeralda y Las Montañas conservan sus recuperaciones y puntos locales, que no son derrotas de Game Over.

La implementación se reparte entre `GameOverScene` y un hook de integración sobre la muerte por pinchos del entrenamiento. Este hook es una solución transitoria para evitar reestructurar `TrainingScene` mientras se siguen realizando cambios frecuentes sobre esa escena; cuando se estabilice el entrenamiento, la lógica de muerte deberá integrarse directamente en la propia escena.
