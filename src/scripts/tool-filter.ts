// Tool chips link the stack to the work that uses it.
// - Hovering or focusing a chip (`[data-tool]`) emits `tool:hover` on `document` (the hero scene
//   listens) and marks every `[data-tools]` element on the page as a hit or a miss.
// - On the projects page, `?tool=<id>` dims the rows that don't use the tool and shows a chip
//   that clears the filter. Without JS every row stays as it is.
// - `<details data-hover-open>` (the about page's roles) also opens on mouse hover.

const HIT = 'tool-hit';
const MISS = 'tool-miss';

function mark(id: string | null) {
  for (const el of document.querySelectorAll<HTMLElement>('[data-tools]')) {
    const has = !!id && (el.dataset.tools ?? '').split(' ').includes(id);
    el.classList.toggle(HIT, !!id && has);
    el.classList.toggle(MISS, !!id && !has);
  }
  for (const chip of document.querySelectorAll<HTMLElement>('[data-tool]'))
    chip.classList.toggle('on', chip.dataset.tool === id);
  document.dispatchEvent(new CustomEvent('tool:hover', { detail: id }));
}

function bindChips() {
  for (const chip of document.querySelectorAll<HTMLElement>('[data-tool]')) {
    if (chip.dataset.bound) continue;
    chip.dataset.bound = 'true';
    const id = chip.dataset.tool ?? null;
    chip.addEventListener('pointerenter', () => mark(id));
    chip.addEventListener('focus', () => mark(id));
    chip.addEventListener('pointerleave', () => mark(null));
    chip.addEventListener('blur', () => mark(null));
  }
}

/** `/projects?tool=<id>`: dim what doesn't use the tool. */
function applyQuery() {
  const bar = document.querySelector<HTMLElement>('[data-tool-filter]');
  if (!bar) return;
  const id = new URLSearchParams(location.search).get('tool');
  const rows = document.querySelectorAll<HTMLElement>('.index [data-tools]');
  const set = (tool: string | null) => {
    for (const row of rows) {
      const off = !!tool && !(row.dataset.tools ?? '').split(' ').includes(tool);
      row.classList.toggle('off', off);
    }
    bar.hidden = !tool;
    const name = bar.querySelector('[data-tool-name]');
    if (name) name.textContent = tool ?? '';
  };
  set(id);
  bar.querySelector('a')?.addEventListener('click', (e) => {
    e.preventDefault();
    history.replaceState(null, '', location.pathname);
    set(null);
  });
}

/** `<details data-hover-open>` also opens while a mouse is over it. */
function hoverOpen() {
  for (const d of document.querySelectorAll<HTMLDetailsElement>('details[data-hover-open]')) {
    let byHover = false;
    d.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || d.open) return;
      byHover = true;
      d.open = true;
    });
    d.addEventListener('pointerleave', () => {
      if (byHover) d.open = false;
      byHover = false;
    });
    // a click while hover-opened keeps it open
    d.querySelector('summary')?.addEventListener('click', (e) => {
      if (!byHover) return;
      e.preventDefault();
      byHover = false;
    });
  }
}

bindChips();
applyQuery();
hoverOpen();
