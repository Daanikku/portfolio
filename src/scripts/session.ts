// Stages each `[data-session]`: when it scrolls into view its `[data-step]`s are revealed
// in order, prompts are typed and banners print row by row.
// Progressive enhancement: content is only hidden once this script adds `.staging`.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function type(el: HTMLElement) {
  const full = el.dataset.text ?? el.textContent ?? '';
  const line = el.parentElement;
  el.textContent = '';
  line?.classList.add('caret');
  for (const c of full) {
    el.textContent += c;
    await sleep(26 + Math.random() * 38);
  }
  line?.classList.remove('caret');
}

/** Prints a banner (AsciiTitle) one row at a time: line by line, every word's row i together. */
async function print(el: HTMLElement) {
  for (const line of el.querySelectorAll<HTMLElement>('.ln')) {
    const words = [...line.querySelectorAll<HTMLElement>('.bw')].map((w) => [
      ...w.querySelectorAll<HTMLElement>('.r'),
    ]);
    const rows = Math.max(0, ...words.map((w) => w.length));
    for (let i = 0; i < rows; i++) {
      for (const w of words) w[i]?.classList.add('on');
      await sleep(45);
    }
  }
}

async function play(session: Element) {
  // Banners are not steps: hiding a heading would drop it from the accessibility tree. Only their
  // rows are hidden, and a banner outside any step prints in document order between the steps.
  for (const step of session.querySelectorAll<HTMLElement>('[data-step], [data-print]')) {
    if (!step.matches('[data-step]')) {
      if (step.closest('[data-step]')) continue; // printed with its step
      await print(step);
      await sleep(260);
      continue;
    }
    step.classList.add('shown');
    for (const el of step.querySelectorAll<HTMLElement>('[data-type]')) await type(el);
    for (const el of step.querySelectorAll<HTMLElement>('[data-print]')) await print(el);
    await sleep(260);
  }
}

function init() {
  const sessions = document.querySelectorAll('[data-session]');
  if (reduce || !('IntersectionObserver' in window)) return; // everything stays visible, untyped
  document.documentElement.classList.add('staging');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        void play(e.target);
      }
    },
    { rootMargin: '0px 0px -15% 0px' },
  );
  for (const s of sessions) io.observe(s);
}

init();
