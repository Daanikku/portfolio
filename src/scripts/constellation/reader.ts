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
};

export type Reader = {
  open(view: ReaderView): void;
  /** `quiet`: closed by the URL (Back) or to open another route, not by the visitor. */
  close(quiet?: boolean): void;
  prefetch(url: string): void;
  readonly isOpen: boolean;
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
  const cache = new Map<string, Promise<Document>>();
  let quiet = false;
  let token = 0;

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
    up.hidden = !view.up;
    pageLink.hidden = !view.href;
    pageLink.href = view.href ?? '/';
    body.scrollTop = 0;
    if (!dialog.open) {
      dialog.showModal();
      document.documentElement.classList.add('reading');
    }
    body.focus({ preventScroll: true });
    void fill(view, n);
  }

  function close(q = false) {
    if (!dialog.open) return;
    quiet = q;
    dialog.close();
  }

  dialog.addEventListener('close', () => {
    token++;
    document.documentElement.classList.remove('reading');
    const q = quiet;
    quiet = false;
    o.onClose(q);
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
    copy,
  };
}
