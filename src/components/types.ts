/** `result` is optional: leave it out when the section's lede already says it. */
export type ToolCall = { name: string; args?: string; result?: string };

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

/** A section of the site; each is a galaxy (an agent) in the home hero's universe. */
export type SectionId = 'about' | 'experience' | 'projects' | 'stack' | 'contact';
/** A route the hero's orchestrator can run: what the visitor came for. */
export type TaskKey = 'intro' | 'me' | 'knowledge' | 'work';
