# Las Tierras de Arkanis

Aventura 2D familiar de exploración y plataformas. Ocho fragmentos se han dispersado por Arkanis: explora sus mundos y reúne la joya en su portador.

**[Jugar en el navegador](https://manelvencu.github.io/Arkanis/)**

## Empieza por aquí

- [Estado del juego, controles y mapa de documentación](docs/00-indice-y-estado-actual.md)
- [Guía técnica para continuar el desarrollo](docs/guia-desarrollo.md)
- [Tierras del Fuego: geometría de navegación](docs/fire-lands-navigation.md)
- [La Fragua del Volcán: reto lateral](docs/fire-volcano.md)
- [Mar Esmeralda: orilla y balsa](docs/emerald-shore.md)
- [Travesía marítima](docs/emerald-voyage.md) y [Santuario de las Mareas](docs/emerald-sanctuary.md)
- [La Isla Perdida, Templo de la Luz y regreso al Mar Esmeralda](docs/lost-island.md)

## Desarrollo local

Requisitos: **Node.js 24** y npm. Desde la raíz:

```sh
npm install
npm run dev
```

Abre la dirección que imprime Vite. Antes de publicar, ejecuta `npm test`, `npm run build` y los [controles de calidad](docs/guia-desarrollo.md#comprobaciones-antes-de-publicar). El despliegue de `main` se ejecuta en GitHub Actions y publica `dist/` en GitHub Pages; una compilación correcta no equivale por sí sola a una publicación correcta.

Las versiones anteriores de diseño siguen en `docs/`. Cuando no coincidan, consulta primero el código y el índice actualizado.
