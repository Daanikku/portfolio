// Shared by the about page and the hero's constellation panels. The stack lives in ./stack.ts.
import type { Locale } from '../i18n';

/** An experience row: role, years, and the one-line detail it opens to on hover. */
export type Role = [string, string, string];
export type About = { lede: string; bio: string[]; experience: Role[] };

export const about: Record<Locale, About> = {
  en: {
    lede: 'Systems engineering student · AI agents & software architecture.',
    bio: [
      'Final-year Systems Engineering student at Universidad Católica Luis Amigó (graduating July 2027) and software intern at Home Power Colombia. I care about designing AI-powered systems that are secure, reliable and maintainable, bringing software engineering principles to agents, LLMs, MCP and RAG.',
    ],
    experience: [
      [
        'Software engineering intern · Home Power Colombia',
        'Sep 2026 — now',
        'Backend development and maintenance in TypeScript, NestJS and Odoo. AI governance for the secure, standardised adoption of AI in the development lifecycle, and an agent harness with a custom runtime, built on my personal agent-harness project.',
      ],
      [
        'Systems Engineering · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Final year in Medellín, graduating in July 2027. Software architecture, data analysis and machine learning.',
      ],
      ['Google AI Essentials · Google', '2026', 'Google AI certificate.'],
      ['Cloud Foundations · AWS', '2025', 'Amazon Web Services certificate.'],
      ['B1 English · EF SET', '2026', 'EF Standard English Test, B1 level.'],
    ],
  },
  es: {
    lede: 'Ingeniero de sistemas en formación · agentes de IA y arquitectura de software.',
    bio: [
      'Estudiante de último año de Ingeniería de Sistemas en la Universidad Católica Luis Amigó (me gradúo en julio de 2027) y practicante de software en Home Power Colombia. Me interesa diseñar sistemas con IA que sean seguros, confiables y mantenibles, uniendo principios de ingeniería de software con agentes, LLMs, MCP y RAG.',
    ],
    experience: [
      [
        'Practicante de ingeniería de software · Home Power Colombia',
        'sep 2026 — hoy',
        'Desarrollo y mantenimiento de backend con TypeScript, NestJS y Odoo. Gobernanza de IA para adoptarla de forma segura y estandarizada en el ciclo de desarrollo, y un arnés de agentes con runtime propio, construido sobre mi proyecto personal agent-harness.',
      ],
      [
        'Ingeniería de Sistemas · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Último año en Medellín; me gradúo en julio de 2027. Arquitectura de software, análisis de datos y machine learning.',
      ],
      ['Google AI Essentials · Google', '2026', 'Certificado de Google AI.'],
      ['Cloud Foundations · AWS', '2025', 'Certificado de Amazon Web Services.'],
      ['Inglés B1 · EF SET', '2026', 'EF Standard English Test, nivel B1.'],
    ],
  },
};
