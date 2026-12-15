/** A table cell: plain text, or text with a tone. */
export type Tone = 'strong' | 'accent' | 'bad' | 'dim' | 'fg';
export type Cell = string | { text: string; tone?: Tone };
/** `minor` columns hide when the figure is narrow. */
export type Col = { label: string; num?: boolean; minor?: boolean };
export type Step = { name: string; text?: string; on?: boolean };
