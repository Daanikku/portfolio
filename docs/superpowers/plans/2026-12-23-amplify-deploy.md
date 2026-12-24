# Despliegue en AWS Amplify: plan de implementación

> **Para agentes:** usa superpowers:executing-plans para seguir este plan. El usuario ejecuta todos los comandos de Git, GitHub y AWS; el agente edita el repositorio y revisa las salidas. Cada paso de IAM, producción, dominio, reversión o borrado necesita un sí propio del usuario.

**Objetivo:** publicar el portafolio en `https://dcardona.dev` con AWS Amplify Gen 3, sin coste recurrente en AWS.

**Arquitectura:** el sitio sigue siendo estático. Amplify compila `main` tras cada fusión con `pnpm build:amplify` y sirve `.amplify`. Ese comando compila y después `scripts/amplify-output.ts` copia `dist` y escribe las rutas, para que el 404 use la página propia. No hay backend, adaptador de Astro ni variables de entorno.

**Reemplaza a:** Vercel, en `2026-11-30-portfolio-design.md` (Hosting y Analytics) y en la tarea 8 de `2026-11-30-portfolio-site.md`.

## Decisiones

| Tema | Decisión |
|---|---|
| Plataforma | Amplify Gen 3 (`aws amplifygen3`), plan Basic, región `us-east-2`, app `dcardona` |
| Publicación | Git nativo, solo `main`. Sin previews por PR |
| Dirección | `dcardona.dev`; `www` redirige con un 301. DNS en Namecheap |
| Cuenta de AWS | Pasa de Free a Paid al empezar: una cuenta Free se cierra a los 6 meses o al agotar los créditos |
| Analítica | Se elimina `@vercel/analytics`, sin sustituto |
| Coste | 0 USD en AWS: logs de visitas y firewall apagados, sin alarmas y sin Amplify Pro |

## Fase 1. Cuenta (usuario)

- [ ] Usar la cuenta personal: `export AWS_PROFILE=personal`, y comprobarla con `aws sts get-caller-identity`. Una política de su organización solo admite Amplify en `us-east-2`.
- [ ] Pasar la cuenta a Paid en <https://console.aws.amazon.com/billing/home?#/freetier/upgrade>.
- [ ] Activar MFA en root y usar un usuario administrador con MFA, sin claves de acceso.
- [ ] Crear en Budgets una alerta con la plantilla «Zero spend budget».
- [ ] Actualizar AWS CLI a la 2.43.0 o posterior e iniciar sesión con `aws login`.

**Aceptado si:** `aws amplifygen3 app list --region us-east-2` responde sin error.

## Fase 2. Repositorio (agente; Git, el usuario)

- [ ] `tests/e2e/seo.spec.ts`: la URL canónica y `og:image` usan `https://dcardona.dev`. Debe fallar antes de cambiar `site`.
- [ ] `astro.config.mjs`: `site: 'https://dcardona.dev'`.
- [ ] Quitar `@vercel/analytics` de `package.json`, el lockfile, `BaseLayout.astro` y `TextLayout.astro`, y `.vercel/` de `.gitignore`.
- [ ] Crear `amplify.jsonc`: instalación, compilación, carpeta de salida y `/` → `/en/` con un 302.
- [ ] Actualizar README, CONTRIBUTING, CLAUDE.md y AGENTS.md, y anotar la spec y el plan antiguos.

**Aceptado si:** pasan `pnpm lint && pnpm check && pnpm test && pnpm build` y `pnpm e2e`, y `src/` no menciona Vercel.

## Fase 3. App y preview (usuario)

- [ ] Crear la app: `aws amplifygen3 create --region us-east-2`. Conserva el `amplify.jsonc` existente.
- [ ] Dar a `preview` y `production` un rol que solo escriba logs de compilación (`env edit --role-arn`) y borrar los roles `PowerUserAccess` que crea la CLI. La compilación usa todos los permisos del rol.
- [ ] Apagar los logs de visitas: `aws amplifygen3 logs-config edit --access-log-cwl-sampling-rate 0 -e production`. Comprobar con `logs-config get -e production`.
- [ ] Publicar en preview: `aws amplifygen3 deploy`. Sube el árbol de trabajo salvo lo que excluye `.gitignore`.
- [ ] Limitar los logs de compilación a 7 días: `aws logs put-retention-policy --log-group-name /aws/amplifygen3/dcardona/build --retention-in-days 7 --region us-east-2`.

**Aceptado si**, en la URL de preview:

- `/` lleva a `/en/`; `/en/`, `/es/`, los CV y `/og/en.png` responden 200.
- Una ruta inexistente responde 404 con la página propia. Amplify respondió solo «Not Found», también con `@aws-amplifygen3/adapter-astro` 1.0.2 (24 de diciembre): su manifiesto no envía las rutas desconocidas a `404.html`. Lo hace `scripts/amplify-output.ts`, comprobado en preview. `spa_fallback` no sirve, porque responde 200.
- `/en/projects/test-fixture/` no existe.
- La escena 3D funciona en móvil y escritorio.
- La página de uso muestra que una compilación gasta poco de las 5 vCPU-horas mensuales.

## Fase 4. GitHub y producción (usuario)

- [ ] Conectar solo el repositorio `portfolio`: `aws amplifygen3 app edit --git https://github.com/Daanikku/portfolio --git-branch main`.
- [ ] Quitar los despliegues de otras ramas, que se activan al conectar: `aws amplifygen3 env edit --git-branch "" --env preview`.
- [ ] Fusionar el PR de la fase 2 con el CI en verde. Eso lanza la primera publicación.

**Aceptado si:** producción se publica sola al fusionar y otra rama no despliega nada.

## Fase 5. Dominio (usuario)

- [ ] Guardar una captura del DNS actual. No tocar los registros MX ni TXT.
- [ ] `aws amplifygen3 domain add dcardona.dev --env production --dns-type manual`.
- [ ] Copiar en Advanced DNS los registros que muestre. La raíz (`@`) usa ALIAS; antes hay que quitar de ese host cualquier A, AAAA, CNAME o URL Redirect.
- [ ] Esperar a que esté activo: `aws amplifygen3 domain verify dcardona.dev --watch --timeout 30m`. El plazo máximo es de 72 horas.
- [ ] `aws amplifygen3 domain add www.dcardona.dev --redirect-to dcardona.dev`, con sus registros.

**Aceptado si:** `https://dcardona.dev` carga con un certificado válido y `www` responde 301.

## Fase 6. Cierre

- [ ] Revisar el sitio público y medir Lighthouse (objetivo ≥ 95).
- [ ] Ensayar una reversión.
- [ ] Confirmar 0 USD en la consola de facturación una semana después.

## Recuperación

- Si falla la compilación, la versión anterior sigue en línea. El registro se lee con `aws amplifygen3 logs get --log-type build -d <id> -e production`.
- Si se publica un error, `aws amplifygen3 rollback --env production` y después un PR que lo revierta: la siguiente publicación lo traería de vuelta.
- `dist` funciona en cualquier hosting estático.

## Riesgos

| Riesgo | Medida |
|---|---|
| Al agotar 100 GB o 1 millón de peticiones, el sitio se detiene hasta el día 1 | Avisos de AWS al 50, 80 y 100 % |
| La cuenta Paid no tiene tope de gasto | Alerta de gasto cero; no activar otros servicios |
| Amplify instala el pnpm más reciente, no el de `packageManager` | El lockfile fija las dependencias |
| La compilación corre en Linux arm64 sin compilador de C/C++ | La primera compilación en preview lo comprueba |
| Un sitio estático no admite cabeceras propias, como CSP | No hay login ni formularios que envíen datos |
