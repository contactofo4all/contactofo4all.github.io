# contactofo4all.github.io

Páginas de redirección de FO4ALL (sin datos del negocio ni código del sistema):

| Dirección | Destino |
|---|---|
| `https://contactofo4all.github.io/catalogo` | **Catálogo público** (página propia: pide los datos a `…/exec?vista=catalogo-json`) |
| `https://contactofo4all.github.io/panel` | Panel de gestión (`…/exec`). En Safari muestra el botón "Entrar" (para instalar el ícono con el logo); desde el ícono entra directo |
| `https://contactofo4all.github.io` | Lleva a `/catalogo/` |

Si alguna vez cambia el enlace de la aplicación (por crear una "Nueva implementación" en Apps Script),
hay que actualizar la dirección dentro de `index.html`, `catalogo/index.html` y `panel/index.html`.

## Catálogo

`catalogo/index.html` y `catalogo/app.js` muestran el catálogo directamente en GitHub Pages (sin el
marco de Google), para que funcione dentro de Instagram, Facebook y WhatsApp. Los datos públicos
(nombre, precio, tallas disponibles, fotos, ofertas) se piden a la aplicación con `?vista=catalogo-json`.
`app.js` es una copia de `src/CatalogoApp.html` del repositorio `fo4all-gestion`: si se cambia el diseño
del catálogo, hay que actualizar ambos.
