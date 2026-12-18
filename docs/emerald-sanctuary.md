# Mar Esmeralda — Templo de las Mareas

Las dos marcas del viaje permiten atracar en el santuario. Su fachada usa el sprite de arenisca transparente `temple-exterior.webp`; el interior es una **escena independiente**, `EmeraldSanctuaryScene`. Los habitantes acuáticos son Nerio, oficiante de las mareas; Liria, guardiana del arrecife; y Talasa, guardiana de las perlas. Hablar con ellos por proximidad da indicios, nunca entrega el fragmento ni bloquea el paso.

La pasarela central lleva al altar. Explora con flechas o WASD, y usa Espacio, E o Intro junto a un guardián, el altar o la salida. El mando táctil incluye dirección y acción. No se gasta energía ni se alteran las monedas. La puerta inferior, Escape o el botón «Volver a la balsa» vuelven a `EmeraldVoyageScene` con `returnFromSanctuary: true`.

## El mural de las mareas

Accionar el altar abre un **tablero en primer plano**; caminar y accionar elementos de la sala queda pausado mientras está abierto. Es un puzzle deslizante de 4 × 4: 15 piezas de una misma ilustración y un hueco. Se mueve únicamente una pieza que comparte lado con el hueco, con toque/clic; las flechas desplazan el hueco. La imagen de referencia sigue visible en un panel lateral. No hay cronómetro ni límite de movimientos. Hay numeración opcional, reinicio y cierre. Cerrar y volver a abrir dentro de la misma visita conserva la posición de las piezas y el contador; reiniciar restaura la mezcla original.

La mezcla se crea desde el mural completo mediante 26 desplazamientos legales sin retroceso inmediato y distancia Manhattan 16 (hay una solución reproducible de 26 movimientos). Así nunca se publica una permutación insoluble. El programa comprueba **todo el orden** antes de mostrar la imagen completa. Una vez ensamblada, aparece «Recoger el fragmento del mar»; el fragmento solo se concede al confirmar, y la cinemática real lo coloca en el portador. Volver al santuario una vez obtenido muestra el altar vacío y permite conversar o salir, sin duplicados.

## Implementación y pruebas

- `src/emeraldSanctuary.ts`: única fuente de geometría, a 65 px por celda, mundo fijo. Lo que parece agua o muro bloquea; toda losa visible de las pasarelas admite paso. El plano solo existe como dato: no se muestra cuadrícula exterior.
- `src/scenes/EmeraldSanctuaryScene.ts`: carga y presentación, personaje activo, guardianes con dos poses, diálogos, entrada al mural y transiciones.
- `src/emeraldMosaic.ts`: estado y reglas puras del 15-puzzle; no depende del navegador.
- `src/emeraldMosaicBoard.ts`: presentación, referencia completa, piezas y modal; el mismo arte se divide en celdas mediante marcos de textura, sin reexportar 15 archivos.
- `public/assets/world/emerald-sanctuary/`: arte WebP optimizado. `mosaic.webp` es un cuadrado de 1024 px; las divisiones son de 256 px.
- `node scripts/test-emerald-sanctuary.mjs`: conectividad de la sala, colisión con agua, interacción alcanzable, validez de la mezcla, movimientos ilegales inmutables, solución y estado final.
