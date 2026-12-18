# Muros del laberinto del Desierto de los Mil Soles

La estética del interior de la pirámide usa piedra tallada con greca y
lanzadores de fuego en forma de cabeza de jaguar. Cada sprite ocupa la
celda completa y se empalma sin huecos tanto horizontal como verticalmente.

| Textura en `public/assets/world/desert/desert-temple/walls/` | Uso |
| --- | --- |
| `aztec-wall.webp` | Bloques fijos, muros móviles y cierres. |
| `aztec-wall-jaguar-down.webp` | Lanzador visible que dispara hacia abajo. |
| `aztec-wall-jaguar-right.webp` | Lanzador lateral; se refleja para disparar a la izquierda. |

Las texturas se cargan en `MazeScene.preload`. Siguen intactos
la cuadrícula de 32 × 32, las celdas, las colisiones, los muros móviles y
la lógica del laberinto. Los lanzamientos conservan textura, posiciones,
dirección, desplazamiento de salida, cadencia, velocidad y daño originales.
Como antes, el disparo hacia arriba no tiene una boca visible desde la cámara.

## Cierres según la fase de la aventura

`MazeScene.createGateBlocks` representa cada celda de cierre con la misma
piedra modular, sin rectángulos de depuración ni barreras invisibles.

- Acceso sur a cámara central: C39–C42/F47, cuatro bloques. Se abre con
  los hitos ya existentes (Sol Negro y Brasero Sagrado).
- Puerta norte: C40–C43/F34, cuatro bloques.
- Paso de retorno suroeste: C6–C7/F76–F77, cuatro bloques en 2 × 2.
- Tras recoger el fragmento, norte y suroeste desaparecen y vuelve a
  cerrarse el acceso sur con las mismas piedras.

La apertura y el cierre usan las condiciones y celdas preexistentes; no
se modifica el recorrido, los hitos, las trampas ni el daño.
