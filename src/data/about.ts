// Shared by the about page and the hero's constellation panels. The stack lives in ./stack.ts.
import type { Locale } from '../i18n';
import { iconSrc } from './stack';

/** Who a role was with: its logo in public/icons, or until there is one its initials (`mark`). */
export type Org = { icon?: string; mark: string };
/** An experience row: role, years, the one-line detail it opens to on hover, and the org. */
export type Role = [string, string, string, Org];

// Orgs without a logo in a licensed set show their initials (a logo file in public/icons + `icon` swaps it in).
export const orgIcon = (o: Org) => (o.icon ? iconSrc(o.icon) : undefined);

const HOME_POWER: Org = { mark: 'HP' };
const LUIS_AMIGO: Org = { mark: 'UA' };
const GOOGLE: Org = { icon: 'google-icon', mark: 'G' };
const AWS: Org = { icon: 'aws', mark: 'AWS' };
const EF_SET: Org = { mark: 'EF' };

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
        HOME_POWER,
      ],
      [
        'Systems Engineering · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Final year in Medellín, graduating in July 2027. Software architecture, data analysis and machine learning.',
        LUIS_AMIGO,
      ],
      ['Google AI Essentials · Google', '2026', 'Google AI certificate.', GOOGLE],
      ['Cloud Foundations · AWS', '2025', 'Amazon Web Services certificate.', AWS],
      ['B1 English · EF SET', '2026', 'EF Standard English Test, B1 level.', EF_SET],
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
        HOME_POWER,
      ],
      [
        'Ingeniería de Sistemas · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Último año en Medellín; me gradúo en julio de 2027. Arquitectura de software, análisis de datos y machine learning.',
        LUIS_AMIGO,
      ],
      ['Google AI Essentials · Google', '2026', 'Certificado de Google AI.', GOOGLE],
      ['Cloud Foundations · AWS', '2025', 'Certificado de Amazon Web Services.', AWS],
      ['Inglés B1 · EF SET', '2026', 'EF Standard English Test, nivel B1.', EF_SET],
    ],
  },
};
