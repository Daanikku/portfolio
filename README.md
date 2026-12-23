# Portfolio

My personal site, drawn as a small universe you can explore: **[dcardona.dev](https://dcardona.dev)**

![The home page: five galaxies, one per section, around the name Daniel Cardona](docs/readme/home.png)

## How it works

Each section of the site is a galaxy. Drag to look around, then pick one and the camera travels to it.

Inside a galaxy, each star system is one item: a project, a skill, a job. Pick a system and its page opens in a window over the scene.

<p>
  <img src="docs/readme/projects.png" width="49%" alt="The projects window: its galaxy at the top and the list of projects below">
  <img src="docs/readme/project.png" width="49%" alt="A project's window: a sun made of code symbols, with the logos of its tools in orbit">
</p>

## Under the hood

- **Static first.** The site is built with [Astro](https://astro.build). The 3D scene uses [three.js](https://threejs.org), which loads separately and only if the browser supports WebGL2.
- **Readable without the scene.** The content is plain HTML, so it works without JavaScript or WebGL. Animations respect `prefers-reduced-motion`.
- **Two languages.** Everything is available in English and Spanish.
- **Checked on every pull request.** Biome, type checks, Vitest unit tests and Playwright browser tests all have to pass.
- **Published on merge.** [AWS Amplify](https://aws.amazon.com/amplify/) builds `main` and serves the static files.

## Run it locally

You need Node 24 or later and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/Daanikku/portfolio.git
cd portfolio
pnpm install
pnpm dev
```

Then open <http://localhost:4321>. The other commands and the workflow are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is under the [MIT License](LICENSE): use it and learn from it.

My personal content is not covered by it, all rights reserved: the texts in `src/content` and `src/data`, the CVs in `public/cv` and the screenshots. Fonts and logos keep their own licenses ([fonts](public/fonts), [icons](public/icons/icons-credits.json)), and brand logos belong to their owners.
