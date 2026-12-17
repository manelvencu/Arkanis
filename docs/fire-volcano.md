# La Fragua del Volcán

Nivel lateral de las Tierras del Fuego. Los pisos y colisiones los define
`src/fireVolcanoCourse.ts`, independientemente de la ilustración del fondo.
Las ilustraciones del fondo y los materiales de basalto y magma están en
`public/assets/world/fire-lands/volcano/`: se desplazan o repiten sin alterar la
geometría. El exterior abre `FireVolcanoScene` y le pasa la identidad del jugador. La
salida de vuelta vuelve al punto de entrada, sin borrar el progreso exterior.

## Recorrido

1. **El puente quebrado.** Un obstáculo bajo enseña el salto antes del primer
   foso. El primer respiradero se ilumina antes de expulsar una bola hacia arriba.
2. **La forja dormida.** La primera llama azul guarda el avance y restaura la
   protección. Empuja el bloque de basalto hasta la placa para abrir la reja;
   después, salta por encima del bloque y sigue. La reja permanece abierta
   aunque recibas un golpe.
3. **El corazón de la montaña.** La segunda llama azul precede al tramo final,
   con fosos y bolas de lava en ambos sentidos. Cuando alcanzas el pedestal se
   inicia la escena que encaja el fragmento original de Fuego en el portador.

## Controles y señales

- Flechas o **A/D** para andar. **Espacio**, **↑** o **W** para saltar.
- Mantén la dirección hacia un bloque movible para empujarlo. En pantallas
  táctiles hay botones para moverse y saltar.
- Un respiradero marca el sentido del disparo y su carril con trazos y destellos
  antes de lanzar. Cada impacto gasta un corazón de protección del volcán;
  al agotarlos, o al caer a la lava, vuelves al último refugio. Estos corazones
  no modifican las monedas ni la energía de las Tierras del Fuego.
- **Esc** o «Volver al exterior» deja el volcán. Si vuelves a entrar, se
  reinicia su recorrido, pero el fragmento se conserva si ya lo recogiste.

## Prueba

`node scripts/test-fire-volcano.mjs`: señales de aviso en ambos sentidos, salto,
colisión de la reja cerrada, empuje hasta la placa, caídas, impacto y ruta
completa sin recibir daño. Las rutas se prueban con los mismos pasos de
simulación que la escena, sin teletransporte.
