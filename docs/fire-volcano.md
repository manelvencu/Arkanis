# La Fragua del Volcán

Nivel lateral de las Tierras del Fuego. Los pisos y colisiones los define
`src/fireVolcanoCourse.ts`, independientemente de la ilustración del fondo.
El fondo, los materiales de basalto y magma, y el tótem con su capa de
luz están en `public/assets/world/fire-lands/volcano/`. Son elementos
visuales: no alteran las colisiones. El carril, bloque empujable, placa y compuerta usan sprites de obsidiana y bronce aprobados; la compuerta conserva el marco al abrirse y la placa indica activación en cian. El exterior abre `FireVolcanoScene` y le pasa la identidad del jugador. La
salida de vuelta vuelve al punto de entrada, sin borrar el progreso exterior.

## Recorrido

1. **El puente quebrado.** Un tótem ya encendido marca el punto de partida. Un
   obstáculo bajo precede al primer foso. Aparecen bolas de lava ascendentes
   y descendentes, sin indicadores ni avisos previos.
2. **La forja dormida.** El siguiente tótem de lava guarda el avance y restaura la
   protección. Empuja el bloque de basalto hasta la placa para abrir la reja;
   después, salta por encima del bloque y sigue. La reja permanece abierta
   aunque recibas un golpe.
3. **El corazón de la montaña.** El último tótem de lava precede al tramo final,
   con fosos y bolas de lava en ambos sentidos. Cuando alcanzas el pedestal se
   inicia la escena que encaja el fragmento original de Fuego en el portador.

## Controles y señales

- Flechas o **A/D** para andar. **Espacio**, **↑** o **W** para saltar.
- Mantén la dirección hacia un bloque movible para empujarlo. En pantallas
  táctiles hay botones para moverse y saltar.
- Los surtidores no tienen marcas y no hay carteles que desvelen el reto.
  Al pasar junto a un nuevo tótem, el símbolo de lava se enciende y se restaura
  la protección. Cada impacto gasta un corazón; si se agotan, o si caes a la
  lava, vuelves al último tótem encendido. Los corazones no modifican las
  monedas ni la energía de las Tierras del Fuego.
- **Esc** o «Volver al exterior» deja el volcán. Si vuelves a entrar, se
  reinicia su recorrido, pero el fragmento se conserva si ya lo recogiste.

## Prueba

`node scripts/test-fire-volcano.mjs`: lanzamientos sin avisos en ambos sentidos, salto,
colisión de la reja cerrada, empuje hasta la placa, caídas, impacto y ruta
completa sin recibir daño. Las rutas se prueban con los mismos pasos de
simulación que la escena, sin teletransporte.
