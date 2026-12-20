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

Al finalizar, se reinicia `TrainingScene` con el mismo personaje seleccionado. Se vuelve a energía 100 y monedas 0. Si la derrota sucede fuera del entrenamiento, también se reinicia el progreso de la aventura (fragmentos, recompensas, inventario y poder de la fragua).

La implementación se reparte entre `GameOverScene` y un hook de integración sobre la muerte por pinchos del entrenamiento. Este hook es una solución transitoria para evitar reestructurar `TrainingScene` mientras se siguen realizando cambios frecuentes sobre esa escena; cuando se estabilice el entrenamiento, la lógica de muerte deberá integrarse directamente en la propia escena.
