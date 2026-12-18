# Mar Esmeralda · Travesía

La balsa se construye en la orilla. Desde allí hay navegación libre de 360° en un mapa de **5120 × 3840**. El objetivo es reunir dos sellos de marea, superar el santuario y cruzar el último temporal hasta la niebla de la Isla Perdida.

## Controles
- Flechas o WASD para navegar; el mando táctil también admite diagonales.
- **V** o el botón de vela cambia entre izar y remar. A vela hay más velocidad; a remo hay más control y menos deriva.
- **Espacio** o el botón de acción permite tomar el sello, descansar, acceder al santuario o volver a la costa según la boya cercana.
- **M** abre la carta náutica con los puntos de interés y la posición de la balsa. La navegación y los peligros se pausan mientras se consulta.
- La brújula indica el próximo objetivo. Los sellos requieren recoger la vela para estabilizar la balsa.

## Recorrido y reglas
1. Rodear por el sur los arrecifes de entrada hacia el sello de las Corrientes.
2. Una corriente visible empuja hacia el sur e impide atajar en línea recta hacia el norte. Tiene paso por el extremo oriental, sin muro invisible.
3. En aguas centrales, las serpientes siguen a la balsa dentro de su territorio. Navegar fuera de su alcance, esconderse tras una roca o entrar en aguas de un refugio corta la persecución.
4. El refugio de los Navegantes es opcional; al amarrar recupera energía y concede una única vez seis monedas del cofre.
5. Pasar por las aguas de los remolinos para llegar al segundo sello. Sus núcleos dañan, mientras que la corriente se puede sortear abriendo distancia y remando.
6. Los **dos sellos son llaves**, no fragmentos. Permiten entrar en el Santuario del Mar. Solo su recompensa entrega el único fragmento de este mundo.
7. Tras el santuario, rodear por el norte el último temporal. Con el fragmento, al entrar en la niebla la balsa desaparece y el mapa mundial muestra la Isla Perdida.

Si la balsa vuelca, vuelve a la última boya segura y conserva monedas y sellos. El progreso está vinculado a la aventura actual en memoria; no se transfiere a otra partida ni a una recarga. Los arrecifes tienen contornos sólidos, quitan energía al impactar con velocidad y admiten rozarlos despacio.

## Implementación
- `src/emeraldVoyage.ts`: coordenadas, zonas, colisión, corrientes, navegación, IA, estado y reglas.
- `src/scenes/EmeraldVoyageScene.ts`: escenas, atlas, agua, espuma, HUD, carta náutica, interacciones y efectos.
- `src/emeraldRaftVisual.ts`: render del piloto y la balsa por personaje y dirección.
- `public/assets/world/emerald-voyage/`: arrecifes, islotes, remolinos, serpientes, sellos, boya, cofre y niebla. Agua y costa compartidas con la orilla.
- `scripts/test-emerald-voyage.mjs`: recorrido secuencial, colisión, corrientes, remolino, serpientes, refugio, llaves y reapertura de la ruta.
