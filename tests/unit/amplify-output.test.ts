import { describe, expect, it } from 'vitest';
import { routesFor } from '../../scripts/amplify-output';

const routes = routesFor(['en', 'en/about']);
const find = (path: string) => routes.find(({ source }) => new RegExp(source).test(path));

describe('routesFor', () => {
  it.each(['/', '/en', '/en/', '/en/about/', '/robots.txt', '/cv/cv-en.pdf', '/_astro/a.B1.js'])(
    'serves the built file for %s',
    (path) => {
      expect(find(path)?.target.kind).toBe('static');
    },
  );

  it.each(['/nope', '/en/nope', '/en/about/nope/', '/english'])(
    'answers %s with the 404 page',
    (path) => {
      expect(find(path)).toMatchObject({ target: { targetUri: '/404.html' }, statusCode: 404 });
    },
  );
});
