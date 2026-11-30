// Hero canvas: an ASCII heat field with a live, draggable agent graph and a span log.
// Ported from docs/mockups/e-trace-session.html. Listens for `agent:fire` (detail: node id)
// and emits `agent:tokens` (detail: count) for each logged span.
import type { AgentNodeId } from '../components/types';

type GraphNode = { id: AgentNodeId; x: number; y: number; hot: number };
type Edge = [AgentNodeId, AgentNodeId];
type Pulse = { e: Edge; t: number; v: number };
type Palette = { accent: string; fg: [number, number, number]; bg: string; dot: string };

const GRID = 18;
const CHARS = ' .:-=+*#';
const EDGES: Edge[] = [
  ['user', 'planner'],
  ['planner', 'retriever'],
  ['planner', 'tools'],
  ['planner', 'memory'],
  ['retriever', 'llm'],
  ['tools', 'llm'],
  ['memory', 'llm'],
  ['llm', 'evals'],
  ['llm', 'answer'],
  ['evals', 'planner'],
];
const OPS: Partial<Record<AgentNodeId, string>> = {
  planner: 'planner.decide',
  retriever: 'retrieve.hybrid',
  tools: 'tool.call',
  memory: 'memory.read',
  llm: 'llm.generate',
  evals: 'eval.judge',
  answer: 'answer.stream',
};

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim());
  const n = m?.[1] ? Number.parseInt(m[1], 16) : 0xefeee6;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { accent: v('--accent'), fg: hexToRgb(v('--fg')), bg: v('--bg'), dot: v('--border') };
}

export function startAgentGraph(canvas: HTMLCanvasElement, log: HTMLElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const nodes: GraphNode[] = [
    { id: 'user', x: 0.58, y: 0.16, hot: 0 },
    { id: 'planner', x: 0.7, y: 0.27, hot: 0 },
    { id: 'retriever', x: 0.86, y: 0.17, hot: 0 },
    { id: 'tools', x: 0.9, y: 0.39, hot: 0 },
    { id: 'memory', x: 0.62, y: 0.43, hot: 0 },
    { id: 'llm', x: 0.78, y: 0.52, hot: 0 },
    { id: 'evals', x: 0.93, y: 0.6, hot: 0 },
    { id: 'answer', x: 0.66, y: 0.62, hot: 0 },
  ];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const node = (id: AgentNodeId) => byId.get(id) as GraphNode;
  const pulses: Pulse[] = [];
  let palette = readPalette();
  let W = 0;
  let H = 0;
  let narrow = false;
  let mouse = { x: -999, y: -999 };
  let drag: GraphNode | null = null;

  const fgA = (a: number) => `rgba(${palette.fg[0]},${palette.fg[1]},${palette.fg[2]},${a})`;
  const pos = (n: GraphNode): [number, number] =>
    narrow ? [(0.08 + (n.x - 0.56) * 2.3) * W, (0.08 + n.y * 0.42) * H] : [n.x * W, n.y * H];

  function size() {
    const d = Math.min(devicePixelRatio, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * d;
    canvas.height = H * d;
    ctx?.setTransform(d, 0, 0, d, 0, 0);
    narrow = innerWidth < 960;
  }

  function spawn(from?: AgentNodeId) {
    const options = EDGES.filter((e) => !from || e[0] === from);
    const e = options[Math.floor(Math.random() * options.length)];
    if (e) pulses.push({ e, t: 0, v: 0.008 + Math.random() * 0.01 });
  }

  function fire(id: AgentNodeId) {
    const n = byId.get(id);
    if (!n) return;
    n.hot = 1;
    for (let i = 0; i < 3; i++) spawn(id);
    if (reduce) draw(0);
  }

  let lastLog = 0;
  function logSpan(id: AgentNodeId) {
    const op = OPS[id];
    if (!op) return;
    const now = performance.now();
    if (now - lastLog < 240) return;
    lastLog = now;
    const d = new Date();
    const ts = `${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    const ms = Math.round(40 + Math.random() * (id === 'llm' ? 1100 : 220));
    const row = document.createElement('div');
    for (const [text, cls] of [[ts], [op], [`${ms}ms`], ['ok', 'ok']]) {
      const s = document.createElement('span');
      s.textContent = text ?? '';
      if (cls) s.className = cls;
      row.append(s);
    }
    log.append(row);
    while (log.children.length > 11) log.firstElementChild?.remove();
    document.dispatchEvent(new CustomEvent('agent:tokens', { detail: Math.round(ms / 20) }));
  }

  function draw(time: number) {
    if (!ctx) return;
    const alpha = narrow ? 0.5 : 1;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const heat: [number, number, number][] = [
      ...nodes.map((n): [number, number, number] => [...pos(n), 120]),
      ...pulses.map((p): [number, number, number] => {
        const [sx, sy] = pos(node(p.e[0]));
        const [bx, by] = pos(node(p.e[1]));
        return [sx + (bx - sx) * p.t, sy + (by - sy) * p.t, 70];
      }),
      [mouse.x, mouse.y, 140],
    ];
    for (let y = GRID / 2; y < H; y += GRID) {
      for (let x = GRID / 2; x < W; x += GRID) {
        let h = 0;
        for (const [hx, hy, r] of heat) {
          const d = Math.hypot(x - hx, y - hy);
          if (d < r) h = Math.max(h, 1 - d / r);
        }
        const wave = reduce
          ? 0
          : (Math.sin(x * 0.012 + time * 0.0009) + Math.cos(y * 0.015 - time * 0.0007)) * 0.06;
        h = Math.max(0, Math.min(0.999, h + wave + 0.06));
        const c = CHARS[Math.floor(h * CHARS.length)] ?? ' ';
        if (c === ' ') {
          ctx.fillStyle = palette.dot;
          ctx.fillRect(x, y, 1, 1);
          continue;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = h > 0.7 ? palette.accent : fgA(0.18 + h * 0.6);
        ctx.fillText(c, x, y);
        ctx.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = fgA(0.22);
    ctx.setLineDash([3, 4]);
    for (const [s, b] of EDGES) {
      ctx.beginPath();
      ctx.moveTo(...pos(node(s)));
      ctx.lineTo(...pos(node(b)));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const p of pulses) {
      const [sx, sy] = pos(node(p.e[0]));
      const [bx, by] = pos(node(p.e[1]));
      ctx.fillStyle = palette.accent;
      ctx.fillRect(sx + (bx - sx) * p.t - 3, sy + (by - sy) * p.t - 3, 6, 6);
    }
    for (const n of nodes) {
      const [x, y] = pos(n);
      const hot = n === drag || n.hot > 0.3;
      if (narrow) {
        ctx.fillStyle = hot ? palette.accent : fgA(0.55);
        ctx.fillRect(x - 4, y - 4, 8, 8);
      } else {
        const label = `[${n.id}]`;
        const w = ctx.measureText(label).width + 14;
        ctx.fillStyle = palette.bg;
        ctx.fillRect(x - w / 2, y - 11, w, 22);
        ctx.strokeStyle = hot ? palette.accent : fgA(0.5);
        ctx.strokeRect(x - w / 2 + 0.5, y - 10.5, w - 1, 21);
        ctx.fillStyle = hot ? palette.accent : fgA(1);
        ctx.fillText(label, x, y);
      }
      n.hot = Math.max(0, n.hot - 0.015);
    }
    ctx.globalAlpha = 1;
  }

  let visible = true;
  let running = false;
  let ready = false;
  function tick(time: number) {
    if (!visible) {
      running = false;
      return;
    }
    if (Math.random() < 0.08 && pulses.length < 14) spawn();
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i] as Pulse;
      p.t += p.v;
      if (p.t >= 1) {
        const target = node(p.e[1]);
        target.hot = Math.max(target.hot, 0.8);
        pulses.splice(i, 1);
        logSpan(target.id);
      }
    }
    draw(time);
    requestAnimationFrame(tick);
  }
  function run() {
    if (!ready) return;
    if (reduce) {
      draw(0);
      return;
    }
    if (running || !visible) return;
    running = true;
    requestAnimationFrame(tick);
  }

  size();
  addEventListener('resize', () => {
    size();
    if (reduce) draw(0);
  });
  document.addEventListener('agent:fire', (e) => fire((e as CustomEvent<AgentNodeId>).detail));
  document.addEventListener('theme:change', () => {
    palette = readPalette();
    if (reduce) draw(0);
  });
  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    run();
  }).observe(canvas);

  const pointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointermove', (e) => {
    mouse = pointer(e);
    if (drag) {
      drag.x = mouse.x / W;
      drag.y = mouse.y / H;
      if (reduce) draw(0);
    }
  });
  canvas.addEventListener('pointerleave', () => {
    mouse = { x: -999, y: -999 };
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (narrow) return;
    const m = pointer(e);
    drag =
      nodes.find((n) => {
        const [x, y] = pos(n);
        return Math.abs(x - m.x) < 52 && Math.abs(y - m.y) < 14;
      }) ?? null;
    if (drag) canvas.setPointerCapture(e.pointerId);
  });
  addEventListener('pointerup', () => {
    drag = null;
  });

  // Start after the page settles so the canvas never competes with first paint.
  const start = () =>
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      ready = true;
      run();
    });
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
  else setTimeout(start, 200);
}
