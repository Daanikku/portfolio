# Quitar las páginas completas

Estado: aprobado por el usuario el 2026-12-22. Tamaño: cambio pequeño.

## Intención

El portafolio se lee en las ventanas del universo. Se quitan el enlace "view full page ↗" y las páginas
completas de about, proyectos y cada proyecto, en `en` y `es`. Quien abra una de esas URL con WebGL
pasa directo a su ventana.

- **No es objetivo:** el SEO, ni cambiar el aspecto de las ventanas (salvo experiencia y skills, abajo).
- **Sería un fallo:** que una ventana se quede sin texto, que un visitante con WebGL vea la versión de
  texto, o que alguien sin WebGL quede atrapado entre el inicio y una URL que lo devuelve.

## Enfoques

- **A (elegido por el usuario): solo texto en la misma URL.** La URL conserva el texto que carga la
  ventana, sin cabecera, banner, barra de comandos ni pie. Cambio pequeño y respaldo sin WebGL.
- **B: todo dentro del inicio** y las URL solo redirigen. No queda nada en ellas, pero el inicio carga
  siempre todos los proyectos y hay que crear otra forma de leerlos sin WebGL.

## Diseño

Decisiones de Claude, salvo lo dicho arriba.

1. **Layout de texto.** Uno nuevo, mínimo, para esas páginas: estilos, `<main>` y un enlace al inicio.
   Lleva `noindex`. Título simple en vez del banner. `BaseLayout` queda para el inicio y la 404.
2. **Paso a la ventana.** Un script en el `<head>` comprueba WebGL2 de verdad (crea el contexto, como
   `constellation/index.ts`) y reemplaza la URL antes de pintar, sin dejar entrada en el historial:

   | URL | Ventana |
   |---|---|
   | `/en/about/` | `/en/#about` |
   | `/en/about/#experience`, `#stack` | `/en/#experience`, `/en/#stack` |
   | `/en/projects/` | `/en/#projects` |
   | `/en/projects/?tool=llms` | `/en/#stack/llms` |
   | `/en/projects/heim/` | `/en/#projects/heim` |

   La correspondencia es una función pura junto a `route.ts`, con tests.
3. **Sin bucles.** Si la escena falla aunque haya WebGL2, el inicio lo anota en `sessionStorage` y las
   páginas de texto no redirigen durante esa sesión. Tampoco redirigen si el navegador bloquea
   `sessionStorage`, y un aviso en el inicio hace lo mismo si su script no llega a cargar.
4. **Ventanas.** Siguen descargando la misma URL. Experiencia y skills muestran solo su sección, no la
   página about entera. Desaparecen el enlace, `reader.page` y su estilo; el mensaje de error queda sin
   enlace.
5. **Enlaces.** La barra de comandos va a la ventana cuando hay WebGL, como ya hace la cabecera. Sin
   WebGL, todo sigue apuntando a las URL de texto.
6. **Limpieza.** Fuera el sitemap y las imágenes OG por página; queda la del inicio por idioma. Fuera
   el código, los estilos y los textos que ya nadie use, comprobándolo uno a uno.
7. **Documentación.** `CLAUDE.md` describe las páginas y el SEO: se actualiza.

La biografía y los enlaces de contacto de la página about quedan en su versión de texto; hoy la ventana
de about ya usa otro texto.

## Comprobación

- Unitarios: la correspondencia de URL, incluidos `?tool=` y una clave desconocida.
- E2E con WebGL: cada tipo de URL abre su ventana y Atrás no vuelve a la URL de texto.
- E2E sin WebGL y sin JavaScript: el texto se lee y no hay bucle.
- Los tests de las páginas completas y del SEO por página se quitan o se adaptan.
- `pnpm lint && pnpm check && pnpm test && pnpm build` y `pnpm e2e`.
