# Rojhius Fig

Editor de diseño de interfaces: lienzo infinito, trazados, auto layout, componentes con variantes, prototipos y exportación. Funciona en el navegador y como programa de Windows, sin cuenta ni servidor.

## Publicar en Vercel

Importa este repositorio en Vercel y pulsa Deploy. `vercel.json` ya indica que la web está en `app/`; no hace falta compilar nada.

## Probar en local

```
npx serve app
```

## Programa de Windows

```
npm install
npm start        # abrirlo
npm run dist     # crear el instalador en dist/
```

## Dónde está cada cosa

| Archivo | Contenido |
| --- | --- |
| `app/core.js` | Documento, auto layout, componentes, historial |
| `app/render.js` | Dibujo en SVG, exportación, CSS y HTML |
| `app/editor.js` | Lienzo, herramientas y atajos |
| `app/ui.js` | Paneles, menús y selector de color |
| `app/app.js` | Archivos, inicio y prototipo |
| `app/extras.js` | Variantes, logo y portada, móvil |
| `app/templates.js`, `app/demo.js` | Plantillas y proyecto de ejemplo |
| `main.js`, `preload.js` | Programa de escritorio (Electron) |
| `tools/` | Pruebas automáticas y generación de iconos |

Los diseños se guardan en el navegador o en el PC de cada persona. Componentes de terceros y sus licencias: `app/licencias.txt`.

Hecho por Jordi Espel · [jordiespel.com](https://jordiespel.com)
