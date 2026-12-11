// Boots the hero constellation after first paint. three.js and the scene load in their own
// chunk; without WebGL (or if loading fails) <html> gets `no-gl` and the nav stays a list.
import type { SectionId, TaskKey } from '../../components/types';
import type { Config, Constellation } from './scene';

function webgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

const idle = (fn: () => void) =>
  'requestIdleCallback' in window
    ? requestIdleCallback(fn, { timeout: 1200 })
    : setTimeout(fn, 200);

export function bootConstellation(root: HTMLElement): void {
  const fail = () => {
    document.documentElement.classList.add('no-gl');
    // no universe to travel in: the header links go back to the real pages (Header.astro)
    for (const a of document.querySelectorAll<HTMLAnchorElement>('header.bar a[data-page]'))
      a.setAttribute('href', a.dataset.page as string);
  };
  if (!webgl()) {
    fail();
    return;
  }
  const config = JSON.parse(root.dataset.config ?? '{}') as Config;
  idle(async () => {
    let scene: Constellation;
    try {
      const { startConstellation } = await import('./scene');
      scene = startConstellation(root, config);
    } catch {
      fail();
      return;
    }
    document.addEventListener('agent:fire', (e) =>
      scene.fire((e as CustomEvent<SectionId>).detail),
    );
    document.addEventListener('orchestrator:run', (e) =>
      scene.run((e as CustomEvent<TaskKey>).detail ?? 'intro'),
    );
  });
}
