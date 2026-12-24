// Turns the build into what Amplify deploys (`.amplify`): the same files, plus the routes that make
// it answer an unknown address with 404.html. Left to itself, Amplify answers with plain text.
import { cpSync, globSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// What Amplify sets when it is given no routes: browsers ask again, its CDN keeps the file until
// the next deploy.
const UNTIL_DEPLOY = 'public, max-age=3, s-maxage=31536000, stale-while-revalidate=31536000';
// The names in _astro change with their content.
const FOREVER = 'public, max-age=31536000, immutable';

const files = (source: string, cacheControl: string) => ({
  source,
  target: { kind: 'static', cacheControl },
});

/** The first match wins. `pages` are the built pages' paths, without the slashes round them. */
export const routesFor = (pages: string[]) => [
  files('^/_astro/.*$', FOREVER),
  files('^/.*\\.[^/.]+$', UNTIL_DEPLOY),
  files(`^/(?:(?:${pages.join('|')})/?)?$`, UNTIL_DEPLOY),
  { source: '^/.*$', target: { kind: 'rewrite', targetUri: '/404.html' }, statusCode: 404 },
];

if (import.meta.main) {
  const pages = globSync('*/**/index.html', { cwd: 'dist' }).map(dirname).sort();
  const manifest = { version: 1, routes: routesFor(pages), compute: {}, staticAssets: 'static' };
  rmSync('.amplify', { recursive: true, force: true });
  mkdirSync('.amplify');
  cpSync('dist', '.amplify/static', { recursive: true });
  writeFileSync('.amplify/deployment-manifest.json', JSON.stringify(manifest, null, 2));
}
