# Monedero de la aventura

Todas las monedas sirven en todos los mundos. Se acumulan desde la Zona de
Entrenamiento, se conservan al cruzar el mapa y se descuentan cuando se
realiza una compra. El único saldo vivo está en `src/coinWallet.ts`;
`VillageProgress.coins` y `arkanis.player.coins` (Registry) son copias
de lectura o proyecciones, nunca un saldo que una escena pueda cargar y
sobrescribir.

| Entrada o salida | Regla por partida |
| --- | --- |
| Zona de Entrenamiento | 16 monedas sueltas y 1 en la prueba de fuerza. Cada objeto paga una sola vez. |
| Cabañas de la ZE | No agregan monedas. Sus cofres siguen registrando lecturas y su contador muestra el saldo actual. |
| Cabaña de monedas de La Aldea | Cada una de sus 10 monedas tiene su propio identificador de cobro. No se repone al volver. |
| Rey del Templo | +30 una vez. La animación de monedas no vuelve a pagar ni puede restaurar una cifra antigua. |
| Mercado del Desierto | −40 por comprar la alfombra cuando hay saldo suficiente; la opción no puede cobrar dos veces. |
| Refugio de los Navegantes (Mar Esmeralda) | +6 al amarrar por primera vez; el cofre no paga de nuevo tras naufragio o regreso. |
| Tesoro olvidado de La Isla Perdida | Recompensa única de 8 monedas; no se repone. |
| Mapa, iglesia, Tierras del Fuego, volcán, resto del Desierto, laberinto, orilla, santuario, La Isla Perdida, Templo de la Luz, travesía de regreso y llegada a Las Montañas Heladas | Muestran o transmiten el mismo saldo sin reinicios ni ajustes automáticos. |

El HUD compartido y los indicadores de escenas con interfaz propia escuchan
los cambios del saldo. Un panel abierto o una escena dormida nunca vuelve a
escribir en el monedero; y el saldo visual se mantiene actualizado al
regresar. Los efectos de recogida son solo visuales.

Elegir personaje para empezar una nueva aventura reinicia el saldo y los
identificadores de cobro. Volver a la ZE desde una derrota o el menú de
desarrollo no empieza otra partida y conserva las monedas ya cobradas. Si se
repite fuerza tras reintentar, la recompensa ya cobrada se muestra como un
destello de runa: permite completar el reto de nuevo pero no paga una segunda
moneda. Actualmente este monedero vive durante la partida en memoria; no se
promete persistencia tras cerrar o recargar el juego.

La alfombra, las losetas, la energía y los objetos de aventura conservan
sus propias reglas. La concesión temporal de una alfombra de pruebas al
entrar en el laberinto no acredita ni cobra monedas.

## Verificación

`node scripts/test-coin-wallet.mjs` prueba saldos, cobros únicos,
compras, valores no válidos, suscripciones y el reinicio de partida.
En navegador se verifica que un mismo saldo aparece en HUD y Registry al
recoger, gastar, volver de interiores y cruzar mundos.
