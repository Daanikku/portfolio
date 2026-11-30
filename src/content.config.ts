import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { projectSchema, writingSchema } from './lib/schemas';

// Entry ids are `<locale>/<translationKey>`, e.g. `en/rag-evals`.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: projectSchema,
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/writing' }),
  schema: writingSchema,
});

export const collections = { projects, writing };
