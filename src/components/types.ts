/** `result` is optional: leave it out when the section's lede already says it. */
export type ToolCall = { name: string; args: string; result?: string };

export type EvalRunProps = {
  suite: string;
  n: number;
  baseline: string;
  /** `value` is a 0–1 score. */
  bars: { label: string; value: number }[];
  rows: { metric: string; baseline: string; v2: string; delta: string; good: boolean }[];
};

export type TraceSpan = {
  name: string;
  depth: 1 | 2 | 3;
  startPct: number;
  widthPct: number;
  ms: number;
  kind: 'run' | 'llm' | 'tool';
};

export type TraceWaterfallProps = { title: string; totalMs: number; spans: TraceSpan[] };

export type ConfigDiffProps = { file: string; lines: { op: ' ' | '-' | '+'; text: string }[] };

export type Stat = { value: string; label: string };

/** A section of the site; each is a galaxy (an agent) in the home hero's universe. */
export type SectionId = 'about' | 'experience' | 'projects' | 'stack' | 'writing' | 'contact';
/** A route the hero's orchestrator can run: what the visitor came for. */
export type TaskKey = 'intro' | 'me' | 'knowledge' | 'work';
