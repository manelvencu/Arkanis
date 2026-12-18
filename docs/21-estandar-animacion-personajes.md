# Estándar de animación de personajes

## Objetivo

Tiana establece el patrón visual y técnico que deberán seguir Lupe, Manel, Cintia y cualquier personaje jugable nuevo. Lupe es el segundo personaje integrado siguiendo exactamente este estándar, por lo que este patrón queda validado como norma general del juego.

## Movimiento cenital

Cada dirección utiliza un PNG idle y dos PNG de caminar.

### Down

Secuencia de movimiento:

`walk-down-01 -> walk-down-02 -> walk-down-01 -> walk-down-02 -> ...`

Al detenerse se muestra `idle-down`.

### Up

Secuencia de movimiento:

`walk-up-01 -> walk-up-02 -> walk-up-01 -> walk-up-02 -> ...`

Al detenerse se muestra `idle-up`.

### Right

Para mejorar la lectura de la zancada al tamaño de juego, la dirección lateral utiliza el idle como postura intermedia:

`walk-right-01 -> idle-right -> walk-right-02 -> idle-right -> ...`

Al detenerse se muestra `idle-right`.

### Left

No es obligatorio crear imágenes independientes para izquierda. Se reutiliza la secuencia de right mediante espejo horizontal (`flipX`):

`walk-right-01 -> idle-right -> walk-right-02 -> idle-right -> ...`

Al detenerse se mantiene `idle-right` con `flipX` activo.

## Reglas visuales

Todos los frames de un mismo personaje deben conservar exactamente la misma identidad visual: rostro, proporciones, ropa, peinado, accesorios, paleta, nivel de detalle y escala aparente. Solo cambia la postura necesaria para representar movimiento o acción.

Los PNG deben utilizar fondo transparente y mantener un lienzo consistente entre frames para evitar saltos de tamaño o de alineación durante la animación.

## Tamaño y física

La imagen visible y el cuerpo físico son conceptos independientes. El personaje puede usar PNG de alta resolución reducidos al tamaño de juego, pero la colisión debe configurarse en coordenadas de mundo y concentrarse en la zona inferior del personaje.

Tiana y Lupe se muestran actualmente a **68×68 px** en la Zona de entrenamiento y utilizan el mismo criterio físico de referencia: cuerpo concentrado en la base del personaje, independiente de la resolución interna del PNG.

Cambiar la resolución del PNG no debe reducir accidentalmente la caja física. El cuerpo del jugador debe seguir permitiendo:

- colisión con árboles, edificios, vasijas y demás sólidos;
- solapamiento fiable con monedas, pinchos y otros elementos recogibles o dañinos;
- una sensación de desplazamiento natural sin bloquear por la cabeza o los brazos del sprite.

Este criterio es obligatorio para todos los personajes jugables.

## Paridad jugable

Mientras no se defina expresamente una habilidad propia de un personaje, todos los protagonistas comparten velocidad, controles, física, recogida de objetos, daño y sistema de disparo. La identidad de cada personaje cambia visualmente, no las reglas básicas de movimiento.

## Familia jugable y reto de plataformas

- **Manel:** gorra de camuflaje, camiseta negra, vaqueros largos, cinturón y mochila de excursión, linterna visible y botas verde oscuro.
- **Cintia:** cabello rubio oscuro, sombrero negro, camiseta blanca, pañuelo rojo, pantalón corto vaquero y botas negras.
- Los dos adultos tienen retrato extraído de su propio sprite y ciclos cenitales completos de dos zancadas por dirección. Su cuerpo físico en entrenamiento conserva los 36×28 px de Lupe y Tiana.
- El módulo `src/characterAssets.ts` centraliza rutas. Las escenas incluyen el identificador de personaje en las claves de textura y animación, de modo que elegir otra persona no reutiliza por error los gráficos de la anterior.
- El reto del volcán utiliza láminas individuales WebP RGBA de 384×384 px, con los pies a un 94 % del lienzo. Reutiliza el arte lateral original de Tiana y Lupe; las nuevas poses son subida/bajada de salto y dos fases de empuje. Cambia la pose, no el tamaño del lienzo ni la colisión del personaje.
- Verificación de recursos: `node scripts/test-character-assets.mjs`.

## Salto y empuje cenital en la Zona de Entrenamiento

Cada protagonista cuenta con nueve poses adicionales en
`public/assets/characters/<id>/training-actions/`, sin sustituir sus poses
de marcha. `getCharacterTrainingActionAssets(id)` devuelve una postura
recogida de salto y dos fases de empuje por vista: frontal (`down`),
posterior (`up`) y lateral derecha (`side`). Para la izquierda se refleja
la lateral. El salto desplaza el sprite en pantalla; ni la sombra ni la
huella de juego deben subir con el dibujo.

Todos los marcos usan WebP RGBA de 384 × 384 px con pies al 94 %, el mismo
tamaño aparente y las prendas y accesorios de cada protagonista. Las dos
fases de empuje mantienen los brazos adelantados y alternan la zancada.
Verificación: `node scripts/test-training-action-assets.mjs`.
