// The reader window (ReaderWindow.astro): a modal <dialog> over the universe with a section's or
// a system's full text. Standalone pages are fetched and their <main> moved in, so the window and
// the fallback page never drift apart; the rest is built from the scene's own data.
import type { Page } from './route';

export type ReaderCopy = {
  universe: string;
  loading: string;
  error: string;
  orbit: string;
};

/** What the window shows: its crumb, its name for screen readers, and its body. */
export type ReaderView = {
  crumb: string[];
  title: string;
  /** The page to fetch, or the nodes to show (contact, systems without a page). */
  page?: Page;
  nodes?: Node[];
  /** The fallback page behind "open as a page"; none for contact, which has no page. */
  href?: string;
  /** Its head is a porthole onto the system or galaxy, under this kicker; `mark`: a galaxy's
   * bullet, its badge once reading has closed the porthole. A `system` is seen close up, and
   * its `logo` is a small mark by the kicker that becomes the badge. */
  port?: { kicker: string; mark?: string; system?: boolean; logo?: HTMLElement | null };
};

/** The porthole while a system's window is open: where it is, how far reading has closed it
 * (0 open, 1 a badge) and how far it has ridden up from the screen's centre as the window
 * opened (0 to 1, eased; 1 once open). The scene frames the system in it. */
export type Porthole = { rect: DOMRect; k: number; ride: number };

/** Where a galaxy's core sits in its porthole (shares of it) and the disc's radius (px): whole and
 * from side to side, higher on a phone, where the title is under it
 * (docs/mockups/w-galaxy-heads.html, 5). */
export function discAt(w: number, h: number) {
  const phone = w < 640;
  return {
    x: phone ? 0.54 : 0.57,
    y: phone ? 0.36 : 0.46,
    r: Math.min(w * (phone ? 0.58 : 0.48), h * 1.55),
  };
}
/** The porthole's height before reading began to close it, from its height at `k` (64px at 1). */
export const portHeight = (height: number, k: number) => (height - 64 * k) / Math.max(0.1, 1 - k);
/** Where a system's sun sits in its porthole (shares of it) and its radius (px): close up at the
 * right end, higher on a phone, where the title is under it (docs/mockups/r-system-head.html, B). */
export function sunAt(w: number, h: number) {
  return { x: 0.72, y: w < 640 ? 0.42 : 0.54, r: Math.min(h * 0.373, w * 0.16) };
}
/** A system's window opens in one move (global.css, .reader.port): its line is drawn through
 * the system for RIDE_DELAY ms, then parts over RIDE ms while the porthole rides up from the
 * line to its place, on the travel curve. */
export const RIDE_DELAY = 200;
export const RIDE = 650;
/** cubic-bezier(.65, 0, .35, 1), the travel curve, solved for y at x. */
function travel(x: number) {
  let u = x;
  for (let i = 0; i < 8; i++) {
    const f = 3 * 0.65 * u * (1 - u) ** 2 + 3 * 0.35 * u * u * (1 - u) + u ** 3 - x;
    const df = 3 * 0.65 * (1 - u) ** 2 + 6 * (0.35 - 0.65) * u * (1 - u) + 3 * 0.65 * u * u;
    if (Math.abs(df) < 1e-6) break;
    u = Math.min(1, Math.max(0, u - f / df));
  }
  return 3 * u * u * (1 - u) + u ** 3;
}

/** How far reading has closed the porthole: 0 where the window opened (a page may open at an
 * anchor, far down), 1 after `closeAt` px of reading on from there. */
export function portK(scrollTop: number, start: number, closeAt = 200) {
  return Math.min(1, Math.max(0, (scrollTop - start) / closeAt));
}

export type Reader = {
  open(view: ReaderView): void;
  /** `quiet`: closed by the URL (Back) or to open another route, not by the visitor. */
  close(quiet?: boolean): void;
  prefetch(url: string): void;
  /** The porthole comes up from the dark: the scene has cut to something else behind it. */
  fade(): void;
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
    /** The visitor leaves the window ("← back", Esc, the backdrop), as it begins to fold. */
    onLeave(): void;
    /** A link inside the window is pointed at or focused (null: no longer). */
    onPoint(url: URL | null): void;
    /** The pointer moves over the porthole (null: it left), and picks what it is on. */
    onAim(e: PointerEvent | null): void;
    onPick(): void;
  },
): Reader {
  const copy = JSON.parse(dialog.dataset.copy ?? '{}') as ReaderCopy;
  const body = dialog.querySelector('[data-reader-body]') as HTMLElement;
  const crumb = dialog.querySelector('[data-reader-crumb]') as HTMLElement;
  const pageLink = dialog.querySelector('[data-reader-page]') as HTMLAnchorElement;
  const portEl = dialog.querySelector('[data-reader-port]') as HTMLElement;
  const shade = dialog.querySelector('[data-reader-shade]') as HTMLElement;
  const shadePort = dialog.querySelector('[data-port-fade]') as HTMLElement;
  const rwin = dialog.querySelector('.rwin') as HTMLElement;
  const [lineA, lineB] = [...dialog.querySelectorAll<HTMLElement>('.rline')] as [
    HTMLElement,
    HTMLElement,
  ];
  /** When the window began to unfold (performance.now()); the porthole's ride runs from it. */
  let openedAt = 0;
  /** How far reading has closed the porthole, and the scroll that closes it all the way. */
  let k = 0;
  const CLOSE_AT = 200;
  /** The scroll the window opened at: the porthole closes from there. */
  let start = 0;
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
    // the document is cached: a page opened again has its ids prefixed already
    for (const el of main.querySelectorAll('[id]:not([id^="r-"])')) el.id = `r-${el.id}`;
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

  const moving = () =>
    dialog.classList.contains('unfolding') || dialog.classList.contains('folding');
  /** The shade dims the whole screen but the porthole: a rectangle with a rectangular hole.
   * While the window unfolds or folds, the hole is only the part of the porthole between the
   * two lines, the part of the window that shows. */
  function cut() {
    if (!dialog.classList.contains('port')) return;
    const r = portEl.getBoundingClientRect();
    let [top, bottom] = [r.top, r.bottom];
    if (moving()) {
      top = Math.max(top, lineA.getBoundingClientRect().top);
      bottom = Math.min(bottom, lineB.getBoundingClientRect().top);
    }
    if (bottom <= top) {
      shade.style.clipPath = 'none';
      return;
    }
    const [x0, y0, x1, y1] = [r.left, top, r.right, bottom].map((v) => `${Math.round(v)}px`);
    shade.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x0} ${y0}, ${x1} ${y0}, ${x1} ${y1}, ${x0} ${y1}, ${x0} ${y0})`;
  }
  /** Keeps the shade's hole on the porthole while the window moves. */
  function track() {
    cut();
    if (dialog.open && moving()) requestAnimationFrame(track);
  }
  function setK(v: number) {
    k = v;
    dialog.style.setProperty('--k', v.toFixed(3));
    cut();
  }
  /** A long name steps down in size until it leaves its system's sun clear. */
  function fitTitle() {
    dialog.style.removeProperty('--ts');
    if (!dialog.classList.contains('sys') || k > 0) return;
    const title = portEl.querySelector('[data-port-title]') as HTMLElement;
    const size = Number.parseFloat(getComputedStyle(title).fontSize);
    const fit = title.clientWidth / title.scrollWidth;
    if (fit < 1) dialog.style.setProperty('--ts', `${Math.max(26, Math.floor(size * fit))}px`);
  }
  new ResizeObserver(() => {
    cut();
    fitTitle();
  }).observe(dialog);
  body.addEventListener(
    'scroll',
    () => {
      if (dialog.classList.contains('port')) setK(portK(body.scrollTop, start, CLOSE_AT));
    },
    { passive: true },
  );

  async function fill(view: ReaderView, n: number) {
    if (view.nodes) {
      // the same text in another state stays in place, so it can move from one to the other
      if (view.nodes.length !== body.childNodes.length || view.nodes[0] !== body.firstChild)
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
      start = body.scrollTop;
      setK(0);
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
    dialog.classList.toggle('port', !!view.port);
    dialog.classList.toggle('sys', !!view.port?.system);
    portEl.hidden = !view.port;
    if (view.port) {
      (portEl.querySelector('[data-port-kicker]') as HTMLElement).textContent = view.port.kicker;
      (portEl.querySelector('[data-port-title]') as HTMLElement).textContent = view.title;
      (portEl.querySelector('[data-port-mark]') as HTMLElement).textContent = view.port.mark ?? '';
      const logo = portEl.querySelector('[data-port-logo]') as HTMLElement;
      logo.replaceChildren(...(view.port.logo ? [view.port.logo] : []));
      dialog.classList.toggle('has-logo', !!view.port.logo);
      o.onPoint(null);
      o.onAim(null);
    }
    pageLink.hidden = !view.href;
    pageLink.href = view.href ?? '/';
    body.scrollTop = 0;
    start = 0;
    // text at hand goes in first: the head's height, which the ride below measures, may hang on it
    if (view.nodes) void fill(view, n);
    // reopened while folding: it stays open, unfolded
    clearTimeout(foldTimer);
    dialog.classList.remove('folding');
    if (!dialog.open) {
      dialog.classList.add('unfolding');
      clearTimeout(unfoldTimer);
      unfoldTimer = window.setTimeout(() => dialog.classList.remove('unfolding'), 1000);
      dialog.showModal();
      document.documentElement.classList.add('reading');
      openedAt = performance.now();
      if (view.port) {
        // the porthole starts its ride on the window's line, at its middle
        const w = rwin.getBoundingClientRect();
        const frame = view.port.system ? sunAt : discAt;
        const at = frame(portEl.offsetWidth, portEl.offsetHeight).y;
        const rest = w.top + portEl.offsetTop + portEl.offsetHeight * at;
        dialog.style.setProperty('--d', `${Math.round(w.top + w.height / 2 - rest)}px`);
        requestAnimationFrame(track);
      }
    }
    body.scrollTop = 0;
    setK(0);
    fitTitle();
    // a link that changed the text around it keeps the focus
    if (!body.contains(document.activeElement)) body.focus({ preventScroll: true });
    if (!view.nodes) void fill(view, n);
  }

  /** The visitor's close folds the window back into its line first; a quiet one (the URL, or
   * on the way to another route) and reduced motion close at once. */
  function close(q = false) {
    if (!dialog.open) return;
    quiet = q;
    if (q || still()) {
      dialog.close();
      if (!q) o.onLeave();
      return;
    }
    if (dialog.classList.contains('folding')) return;
    dialog.classList.add('folding');
    requestAnimationFrame(track);
    foldTimer = window.setTimeout(() => dialog.close(), 320);
    o.onLeave();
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
  // Esc folds the window like "← back" does. The key is taken before it becomes a close request:
  // a browser may refuse to let a second `cancel` in a row be prevented.
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    // with reduced motion the dialog is closed by the time the key would reach the scene, which
    // would take it for its own and climb a level
    e.stopPropagation();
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
  dialog.querySelector('[data-reader-back]')?.addEventListener('click', () => close());
  const point = (e: Event) => {
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    const url = a && new URL(a.href, location.href);
    o.onPoint(url && url.origin === location.origin ? url : null);
  };
  for (const type of ['pointerover', 'focusin']) body.addEventListener(type, point);
  for (const type of ['pointerleave', 'focusout'])
    body.addEventListener(type, () => o.onPoint(null));
  portEl.addEventListener('pointermove', (e) => o.onAim(e));
  portEl.addEventListener('pointerleave', () => o.onAim(null));
  portEl.addEventListener('click', () => o.onPick());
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
    fade() {
      if (!still()) shadePort.animate([{ opacity: 1 }, { opacity: 0 }], 450);
    },
    get isOpen() {
      return dialog.open;
    },
    get port() {
      if (!dialog.open || !dialog.classList.contains('port')) return null;
      const t = (performance.now() - openedAt - RIDE_DELAY) / RIDE;
      const ride =
        still() || !dialog.classList.contains('unfolding')
          ? 1
          : travel(Math.min(1, Math.max(0, t)));
      return { rect: portEl.getBoundingClientRect(), k, ride };
    },
    copy,
  };
}
