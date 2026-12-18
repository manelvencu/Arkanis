# Herrería de la cantera

La **Herrería** está en la casa de basalto de la cantera, la primera plataforma que patrulla un guardián de obsidiana. El mapa local (M) la señala. Interactúa **desde delante de la puerta**, con Espacio o con el botón táctil ✦.

- Dentro, camina con las flechas o la cruceta y empuja los tres bloques de obsidiana contra las placas de cobre. La placa se enciende solo mientras tiene un bloque encima.
- Al encender las tres a la vez, se quedan fijadas y se desbloquea el arcón. Acércate y pulsa Espacio o ✦: salen dos losetas de escarcha que pasan al contador del personaje.
- Si encajas accidentalmente un bloque en un borde, pulsa **R** o el botón **Reiniciar puzle**. Reiniciar no modifica tus recursos. Una vez desbloqueado, no se puede reiniciar para obtener otra recompensa.
- Para regresar, baja por el umbral o pulsa Espacio/✦ allí. Vuelves a la misma posición exterior, sin perder energía ni cambiar el estado de los guardianes, los aldeanos o los arcones. Puedes volver a entrar; la herrería recuerda los bloques, si abrió el arcón y si ya entregó las losetas durante esa partida.

El fondo ilustra una fragua, yunque, mesa, lámparas y herramientas sin cambiar el mapa exterior. La lógica del rompecabezas es independiente de los gráficos (`src/fireWorkshop.ts`), el progreso vive dentro de la partida existente de las Tierras del Fuego y la escena exterior queda suspendida, no reconstruida. Prueba lógica: `node scripts/test-fire-workshop.mjs`.
