// Tool chips link the stack to the work that uses it.
// Hovering or focusing a chip (`[data-tool]`) emits `tool:hover` on `document` (the hero scene
// listens) and marks every `[data-tools]` element on the page as a hit or a miss.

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

bindChips();
