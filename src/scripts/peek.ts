// Index trace-peek: hovering a project row (mouse only) shows its trace shape.
type Trace = { label: string; ms: string; spans: [number, number, boolean][] };

const card = document.querySelector<HTMLElement>('[data-peek-card]');
const label = card?.querySelector('[data-peek-label]');
const ms = card?.querySelector('[data-peek-ms]');
const spans = card?.querySelector('[data-peek-spans]');

if (card && label && ms && spans) {
  for (const a of document.querySelectorAll<HTMLElement>('[data-peek]')) {
    let trace: Trace;
    try {
      trace = JSON.parse(a.dataset.peek ?? '');
    } catch {
      continue;
    }
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      label.textContent = `${trace.label} · trace`;
      ms.textContent = trace.ms;
      spans.replaceChildren(
        ...trace.spans.map(([start, width, llm]) => {
          const d = document.createElement('div');
          d.className = llm ? 'span a' : 'span';
          d.style.marginLeft = `${start}%`;
          d.style.width = `${width}%`;
          return d;
        }),
      );
      card.classList.add('on');
    });
    a.addEventListener('pointerleave', () => card.classList.remove('on'));
    a.addEventListener('pointermove', (e) => {
      card.style.left = `${Math.min(e.clientX, innerWidth - 340)}px`;
      card.style.top = `${e.clientY}px`;
    });
  }
}
