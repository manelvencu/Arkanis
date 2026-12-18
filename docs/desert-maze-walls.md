# Muros del laberinto del Desierto de los Mil Soles

La estética del interior de la pirámide usa piedra tallada con greca y
lanzadores de fuego en forma de cabeza de jaguar. Cada sprite ocupa la
celda completa y se empalma sin huecos tanto horizontal como verticalmente.

| Textura en `public/assets/world/desert/desert-temple/walls/` | Uso |
| --- | --- |
| `aztec-wall.webp` | Bloques fijos, muros móviles y cierres. |
| `aztec-wall-jaguar-down.webp` | Lanzador visible que dispara hacia abajo. |
| `aztec-wall-jaguar-right.webp` | Lanzador lateral; se refleja para disparar a la izquierda. |

Solo se reemplazan rutas de arte en `MazeScene.preload`. Siguen intactos
la cuadrícula de 32 × 32, las celdas, las colisiones, los muros móviles y
la lógica del laberinto. Los lanzamientos conservan textura, posiciones,
dirección, desplazamiento de salida, cadencia, velocidad y daño originales.
Como antes, el disparo hacia arriba no tiene una boca visible desde la cámara.
