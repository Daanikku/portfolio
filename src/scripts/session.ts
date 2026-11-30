// Stages each `[data-session]`: when it scrolls into view its `[data-step]`s are revealed
// in order, prompts are typed, tool spinners spin and bars draw. Steps with `data-node`
// light that node in the agent graph via `agent:fire`.
// Progressive enhancement: content is only hidden once this script adds `.staging`.
import type { AgentNodeId } from '../components/types';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const fireNode = (node: AgentNodeId) =>
  document.dispatchEvent(new CustomEvent('agent:fire', { detail: node }));
export const addTokens = (n: number) =>
  document.dispatchEvent(new CustomEvent('agent:tokens', { detail: n }));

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

async function spin(el: HTMLElement) {
  const frames = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
  const original = el.textContent;
  for (let i = 0; i < 14; i++) {
    el.textContent = frames[i % frames.length] ?? '';
    await sleep(60);
  }
  el.textContent = original;
}

function drawBars(scope: Element) {
  const bars = [...scope.querySelectorAll<HTMLElement>('.track i, .wf .seg')];
  for (const b of bars) b.style.setProperty('--k', '0');
  requestAnimationFrame(() => {
    bars.forEach((b, i) => {
      setTimeout(() => b.style.setProperty('--k', '1'), i * 110);
    });
  });
}

async function play(session: Element) {
  for (const step of session.querySelectorAll<HTMLElement>('[data-step]')) {
    step.classList.add('shown');
    if (step.dataset.node) fireNode(step.dataset.node as AgentNodeId);
    for (const el of step.querySelectorAll<HTMLElement>('[data-type]')) await type(el);
    for (const el of step.querySelectorAll<HTMLElement>('[data-spin]')) await spin(el);
    if (step.querySelector('.track, .wf')) drawBars(step);
    addTokens(160 + Math.floor(Math.random() * 200));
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
