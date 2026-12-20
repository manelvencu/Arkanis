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
2. **La forja dormida.** El siguiente tótem de lava marca el avance y restaura la
   protección. Empuja el bloque de basalto hasta la placa para abrir la reja;
   después, salta por encima del bloque y sigue. La reja permanece abierta
   aunque recibas un golpe.
3. **El corazón de la montaña.** Se mantiene el recorrido anterior con
   fosos y bolas de lava en ambos sentidos. El antiguo final conduce a un
   refugio antes de la nueva extensión.
4. **Las islas de basalto.** Cinco saltos sobre el magma, con repisas
   donde descansar y lanzamientos verticales alternos sin avisos.
5. **El ascensor de lava.** La plataforma sube y baja. Hay que subir a ella
   en un punto accesible y saltar a la galería desde arriba.
6. **La galería de las brasas.** Un escudo de basalto desplazable bloquea
   las bolas que llegan de frente. Pasados los últimos saltos se llega al
   pedestal y la pieza original de Fuego encaja en el portajoyas.

La ruta crece de 3900 a 7550 píxeles lógicos y añade tres tótems. Los
refugios conservan el avance del bloque inicial y no dan pie a duplicar
el fragmento.

## Controles y señales

- Flechas o **A/D** para andar. **Espacio**, **↑** o **W** para saltar.
- Mantén la dirección hacia un bloque movible para empujarlo. En pantallas
  táctiles hay botones para moverse y saltar.
- Los surtidores no tienen marcas y no hay carteles que desvelen el reto.
  Al pasar junto a un nuevo tótem, el símbolo de lava se enciende y se restaura
  la protección. Cada impacto gasta un corazón; si se agotan, o si caes a la
  lava, aparece Game Over. Los tótems restauran la protección estando vivo
  pero no son puntos de reaparición. Los golpes no gastan monedas.
- **Esc** o «Volver al exterior» deja el volcán. Si vuelves a entrar, se
  reinicia su recorrido, pero el fragmento se conserva si ya lo recogiste.

## Prueba

`node scripts/test-fire-volcano.mjs`: lanzamientos sin avisos en ambos sentidos, salto,
colisión de la reja cerrada, empuje hasta la placa, caídas, impacto, uso
del ascensor, protección del escudo y ruta completa hasta el nuevo altar.
Las rutas se prueban con los mismos pasos de simulación que la escena.
