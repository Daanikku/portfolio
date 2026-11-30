// SAMPLE: replace. Evidence blocks for a project, keyed by its translationKey.
// The home teaser shows the first featured project that has an entry here;
// the project's MDX imports the same data so both stay in sync.
import type { ConfigDiffProps, EvalRunProps, Stat, TraceWaterfallProps } from '../components/types';

export type Showcase = {
  tool: string;
  toolResult: string;
  lede: { en: string; es: string };
  evalRun: EvalRunProps;
  trace: TraceWaterfallProps;
  diff: ConfigDiffProps;
  stats: { en: Stat[]; es: Stat[] };
};

export const showcase: Record<string, Showcase> = {
  'rag-evals': {
    tool: 'uv run evals --suite support-qa --compare baseline',
    toolResult: '300/300 cases · 3m48s · $1.12 judge cost',
    lede: {
      en: 'Naive RAG answered fast and wrong. Smaller chunks plus a reranker bought +18% faithfulness for +6% cost.',
      es: 'El RAG ingenuo respondía rápido y mal. Fragmentos más pequeños y un reranker dieron +18% de faithfulness por +6% de costo.',
    },
    evalRun: {
      suite: 'support-qa-v3',
      n: 300,
      baseline: 'baseline = vector-only rag, 1024-token chunks, no rerank',
      bars: [
        { label: 'faithfulness', value: 0.91 },
        { label: 'citation_prec', value: 0.88 },
        { label: 'answer_rel', value: 0.87 },
      ],
      rows: [
        { metric: 'faithfulness', baseline: '0.77', v2: '0.91', delta: '+18%', good: true },
        { metric: 'citation prec.', baseline: '0.64', v2: '0.88', delta: '+24pt', good: true },
        { metric: 'p95 latency', baseline: '3.1s', v2: '2.9s', delta: '−6%', good: true },
        { metric: 'cost / answer', baseline: '$.0019', v2: '$.0020', delta: '+6%', good: false },
      ],
    },
    trace: {
      title: 'trace · query #2291',
      totalMs: 1420,
      spans: [
        { name: 'agent.run', depth: 1, startPct: 0, widthPct: 100, ms: 1420, kind: 'run' },
        { name: 'retrieve.hybrid', depth: 2, startPct: 2, widthPct: 18, ms: 256, kind: 'tool' },
        { name: 'bm25.search', depth: 3, startPct: 2, widthPct: 6, ms: 85, kind: 'tool' },
        { name: 'pgvector.knn', depth: 3, startPct: 2, widthPct: 14, ms: 199, kind: 'tool' },
        { name: 'rerank.xenc', depth: 2, startPct: 21, widthPct: 12, ms: 180, kind: 'tool' },
        { name: 'llm.generate', depth: 2, startPct: 34, widthPct: 58, ms: 824, kind: 'llm' },
        { name: 'guard.cite_check', depth: 2, startPct: 92, widthPct: 8, ms: 112, kind: 'tool' },
      ],
    },
    diff: {
      file: 'rag/config.py',
      lines: [
        { op: ' ', text: 'retriever = "hybrid"        # bm25 + dense' },
        { op: '-', text: 'chunk_size = 1024' },
        { op: '+', text: 'chunk_size = 384           # citation prec. +24pt' },
        { op: '-', text: 'rerank = None' },
        { op: '+', text: 'rerank = "cross-encoder"   # +180 ms, worth it' },
      ],
    },
    stats: {
      en: [
        { value: '1.4s', label: 'p50 end-to-end latency' },
        { value: '$0.002', label: 'cost per answer' },
        { value: '300', label: 'labelled eval cases' },
      ],
      es: [
        { value: '1.4s', label: 'latencia p50 de punta a punta' },
        { value: '$0.002', label: 'costo por respuesta' },
        { value: '300', label: 'casos de eval etiquetados' },
      ],
    },
  },
};
