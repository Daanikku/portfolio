import { z } from 'astro/zod';

const metric = z.object({ label: z.string(), value: z.string() });

export const projectSchema = z
  .object({
    title: z.string(),
    summary: z.string().max(160),
    date: z.coerce.date(),
    featured: z.boolean().default(false),
    order: z.number().default(99),
    metric: metric.optional(),
    stack: z.array(z.string()),
    links: z.object({
      repo: z.url().optional(),
      demo: z.url().optional(),
      post: z.url().optional(),
    }),
    draft: z.boolean().default(false),
    /** `building` shows an "in progress" tag on the index and the case study. */
    status: z.enum(['building', 'shipped']).default('shipped'),
    /** Feeds the index trace-peek. Spans are [startPct, widthPct, llm]. */
    trace: z
      .object({
        label: z.string(),
        ms: z.string(),
        spans: z.array(z.tuple([z.number(), z.number(), z.boolean()])),
      })
      .optional(),
  })
  .refine((d) => !d.featured || d.metric !== undefined, {
    message: 'featured projects need a metric',
    path: ['metric'],
  });
