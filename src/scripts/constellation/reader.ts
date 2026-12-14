// The reader window (ReaderWindow.astro): a modal <dialog> over the universe with a section's or
// a system's full text. Standalone pages are fetched and their <main> moved in, so the window and
// the fallback page never drift apart; the rest is built from the scene's own data.
import type { Page } from './route';

export type ReaderCopy = {
  universe: string;
  loading: string;
  error: string;
  orbit: string;
  open: string;
};

/** What the window shows: its crumb, its name for screen readers, and its body. */
export type ReaderView = {
  crumb: string[];
  title: string;
  /** Show "← galaxy": the window was opened on a system. */
  up: boolean;
  /** The page to fetch, or the nodes to show (contact, systems without a page). */
  page?: Page;
  nodes?: Node[];
  /** The fallback page behind "open as a page"; none for contact, which has no page. */
  href?: string;
  /** A system's window: its head is a porthole onto the system, under this kicker. */
  port?: { kicker: string };
};

/** The porthole while a system's window is open: where it is, and how far reading has closed
 * it (0 open, 1 a badge). The scene frames the system in it. */
export type Porthole = { rect: DOMRect; k: number };

export type Reader = {
  open(view: ReaderView): void;
  /** `quiet`: closed by the URL (Back) or to open another route, not by the visitor. */
  close(quiet?: boolean): void;
  prefetch(url: string): void;
  readonly isOpen: boolean;
  readonly port: Porthole | null;
  readonly copy: ReaderCopy;
};

export function createReader(
  dialog: HTMLDialogElement,
  o: {
    /** A link inside the window that the universe can reach: travel there and return true. */
    follow(url: URL): boolean;
    onClose(quiet: boolean): void;
    onUp(): void;
  },
): Reader {
  const copy = JSON.parse(dialog.dataset.copy ?? '{}') as ReaderCopy;
  const body = dialog.querySelector('[data-reader-body]') as HTMLElement;
  const crumb = dialog.querySelector('[data-reader-crumb]') as HTMLElement;
  const up = dialog.querySelector('[data-reader-up]') as HTMLButtonElement;
  const pageLink = dialog.querySelector('[data-reader-page]') as HTMLAnchorElement;
  const portEl = dialog.querySelector('[data-reader-port]') as HTMLElement;
  const shade = dialog.querySelector('[data-reader-shade]') as HTMLElement;
  /** How far reading has closed the porthole, and the scroll that closes it all the way. */
  let k = 0;
  const CLOSE_AT = 200;
  const cache = new Map<string, Promise<Document>>();
  let quiet = false;
  let token = 0;
  /** The unfold (global.css) marks the cascade with `unfolding`; a visitor's close folds it. */
  let unfoldTimer = 0;
  let foldTimer = 0;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fetchDoc = (url: string) => {
    let doc = cache.get(url);
    if (!doc) {
      doc = fetch(url, { credentials: 'same-origin' })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.text();
        })
        .then((html) => new DOMParser().parseFromString(html, 'text/html'));
      doc.catch(() => cache.delete(url));
      cache.set(url, doc);
    }
    return doc;
  };

  /** The page's stylesheets that this one lacks (a page may ship CSS the home does not). */
  function adoptStyles(doc: Document) {
    const have = new Set(
      [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href),
    );
    for (const l of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
      const href = new URL(l.getAttribute('href') ?? '', location.href).href;
      if (have.has(href)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.append(link);
    }
  }

  /** The page's <main>, without what belongs to the page rather than the text: the session's
   * prompt lines (the window is for reading) and its staging hooks (no script replays them). */
  function extract(doc: Document): Node[] {
    const main = doc.querySelector('main') ?? doc.body;
    for (const el of main.querySelectorAll('.user, .tool, script')) el.remove();
    for (const el of main.querySelectorAll('[data-session]')) el.removeAttribute('data-session');
    for (const el of main.querySelectorAll('[id]')) el.id = `r-${el.id}`;
    return [...main.childNodes].map((n) => document.importNode(n, true));
  }

  function status(text: string, href?: string) {
    const p = document.createElement('p');
    p.className = 'rstatus';
    p.textContent = text;
    if (href) {
      const a = document.createElement('a');
      a.href = href;
      a.textContent = ` ${pageLink.textContent}`;
      p.append(a);
    }
    return p;
  }

  /** The shade dims the whole screen but the porthole: a rectangle with a rectangular hole. */
  function cut() {
    if (!dialog.classList.contains('port')) return;
    const r = portEl.getBoundingClientRect();
    const [x0, y0, x1, y1] = [r.left, r.top, r.right, r.bottom].map((v) => `${Math.round(v)}px`);
    shade.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x0} ${y0}, ${x1} ${y0}, ${x1} ${y1}, ${x0} ${y1}, ${x0} ${y0})`;
  }
  function setK(v: number) {
    k = v;
    dialog.style.setProperty('--k', v.toFixed(3));
    cut();
  }
  new ResizeObserver(cut).observe(dialog);
  body.addEventListener(
    'scroll',
    () => {
      if (dialog.classList.contains('port')) setK(Math.min(1, body.scrollTop / CLOSE_AT));
    },
    { passive: true },
  );

  async function fill(view: ReaderView, n: number) {
    if (view.nodes) {
      body.replaceChildren(...view.nodes);
      return;
    }
    if (!view.page) return;
    body.replaceChildren(status(copy.loading));
    try {
      const doc = await fetchDoc(view.page.url);
      if (n !== token) return;
      adoptStyles(doc);
      body.replaceChildren(...extract(doc));
      const at = view.page.anchor && body.querySelector(`#r-${CSS.escape(view.page.anchor)}`);
      body.scrollTop = at ? (at as HTMLElement).offsetTop - 24 : 0;
    } catch {
      if (n === token) body.replaceChildren(status(copy.error, view.href ?? view.page.url));
    }
  }

  function open(view: ReaderView) {
    const n = ++token;
    crumb.replaceChildren(
      ...view.crumb.flatMap((c, i) => {
        const s = document.createElement(i === view.crumb.length - 1 ? 'b' : 'span');
        s.textContent = c;
        return i ? [document.createTextNode(' / '), s] : [s];
      }),
    );
    dialog.setAttribute('aria-label', view.title);
    crumb.style.setProperty('--n', String(crumb.textContent?.length ?? 0));
    up.hidden = !view.up;
    dialog.classList.toggle('port', !!view.port);
    portEl.hidden = !view.port;
    if (view.port) {
      (portEl.querySelector('[data-port-kicker]') as HTMLElement).textContent = view.port.kicker;
      (portEl.querySelector('[data-port-title]') as HTMLElement).textContent = view.title;
    }
    pageLink.hidden = !view.href;
    pageLink.href = view.href ?? '/';
    body.scrollTop = 0;
    // reopened while folding: it stays open, unfolded
    clearTimeout(foldTimer);
    dialog.classList.remove('folding');
    if (!dialog.open) {
      dialog.classList.add('unfolding');
      clearTimeout(unfoldTimer);
      unfoldTimer = window.setTimeout(() => dialog.classList.remove('unfolding'), 1000);
      dialog.showModal();
      document.documentElement.classList.add('reading');
    }
    setK(0);
    body.focus({ preventScroll: true });
    void fill(view, n);
  }

  /** The visitor's close folds the window back into its line first; a quiet one (the URL, or
   * on the way to another route) and reduced motion close at once. */
  function close(q = false) {
    if (!dialog.open) return;
    quiet = q;
    if (q || still()) {
      dialog.close();
      return;
    }
    if (dialog.classList.contains('folding')) return;
    dialog.classList.add('folding');
    foldTimer = window.setTimeout(() => dialog.close(), 320);
  }

  dialog.addEventListener('close', () => {
    clearTimeout(foldTimer);
    clearTimeout(unfoldTimer);
    dialog.classList.remove('folding', 'unfolding');
    token++;
    document.documentElement.classList.remove('reading');
    const q = quiet;
    quiet = false;
    o.onClose(q);
  });
  // Esc folds the window like the ✕ does. The key is taken before it becomes a close request:
  // a browser may refuse to let a second `cancel` in a row be prevented.
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    close();
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  // a click on the dimmed backdrop (the dialog box itself, outside its content) closes it
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.querySelector('[data-reader-close]')?.addEventListener('click', () => close());
  up.addEventListener('click', () => o.onUp());
  body.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (o.follow(url)) e.preventDefault();
  });

  return {
    open,
    close,
    prefetch: (url) => void fetchDoc(url).catch(() => {}),
    get isOpen() {
      return dialog.open;
    },
    get port() {
      if (!dialog.open || !dialog.classList.contains('port')) return null;
      return { rect: portEl.getBoundingClientRect(), k };
    },
    copy,
  };
}
