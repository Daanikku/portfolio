// Shared by the about page and the hero's constellation panels. The stack lives in ./stack.ts.
import type { Locale } from '../i18n';
import { iconSrc } from './stack';

/** Who a role was with: its logo in public/icons, or until there is one its initials (`mark`). */
export type Org = { icon?: string; mark: string };
/** What an experience row is: a job, a degree or a certificate. */
export type RoleKind = 'work' | 'education' | 'certs';
/** The kinds in the order the site shows them; their names are the `experience.*` UI strings. */
export const KINDS: RoleKind[] = ['work', 'education', 'certs'];
/** An experience row: role, years, the one-line detail it opens to on hover, the org, its kind. */
export type Role = [string, string, string, Org, RoleKind];

/** The rows of each kind, in `KINDS` order and as written inside each; a kind with none is out. */
export const rolesByKind = (roles: Role[]): { kind: RoleKind; roles: Role[] }[] =>
  KINDS.map((kind) => ({ kind, roles: roles.filter((r) => r[4] === kind) })).filter(
    (g) => g.roles.length > 0,
  );

/** A row's label, `role · org`, in its two parts; the org is what follows the last dot. */
export function splitRole(label: string): { role: string; org: string } {
  const at = label.lastIndexOf(' · ');
  return at < 0 ? { role: label, org: '' } : { role: label.slice(0, at), org: label.slice(at + 3) };
}

// TODO(logos): add public/icons/home-power.svg, luis-amigo.svg and ef-set.svg, then set `icon`.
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
        'Software engineering semi junior · Home Power Colombia',
        'Sep 2026 — now',
        'Backend development and maintenance in TypeScript, NestJS and Odoo. AI governance for the secure, standardised adoption of AI in the development lifecycle, and an agent harness with a custom runtime, built on my personal agent-harness project.',
        HOME_POWER,
        'work',
      ],
      [
        'Systems Engineering · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Final year in Medellín, graduating in July 2027. Software architecture, data analysis and machine learning.',
        LUIS_AMIGO,
        'education',
      ],
      ['Google AI Essentials · Google', '2026', 'Google AI certificate.', GOOGLE, 'certs'],
      ['B1 English · EF SET', '2026', 'EF Standard English Test, B1 level.', EF_SET, 'certs'],
      ['Cloud Foundations · AWS', '2025', 'Amazon Web Services certificate.', AWS, 'certs'],
    ],
  },
  es: {
    lede: 'Ingeniero de sistemas en formación · agentes de IA y arquitectura de software.',
    bio: [
      'Estudiante de último año de Ingeniería de Sistemas en la Universidad Católica Luis Amigó (me gradúo en julio de 2027) y practicante de software en Home Power Colombia. Me interesa diseñar sistemas con IA que sean seguros, confiables y mantenibles, uniendo principios de ingeniería de software con agentes, LLMs, MCP y RAG.',
    ],
    experience: [
      [
        'Semi Junior de ingeniería de software · Home Power Colombia',
        'sep 2026 — hoy',
        'Desarrollo y mantenimiento de backend con TypeScript, NestJS y Odoo. Gobernanza de IA para adoptarla de forma segura y estandarizada en el ciclo de desarrollo, y un arnés de agentes con runtime propio, construido sobre mi proyecto personal agent-harness.',
        HOME_POWER,
        'work',
      ],
      [
        'Ingeniería de Sistemas · Universidad Católica Luis Amigó',
        '2022 — 2027',
        'Último año en Medellín; me gradúo en julio de 2027. Arquitectura de software, análisis de datos y machine learning.',
        LUIS_AMIGO,
        'education',
      ],
      ['Google AI Essentials · Google', '2026', 'Certificado de Google AI.', GOOGLE, 'certs'],
      ['Inglés B1 · EF SET', '2026', 'EF Standard English Test, nivel B1.', EF_SET, 'certs'],
      ['Cloud Foundations · AWS', '2025', 'Certificado de Amazon Web Services.', AWS, 'certs'],
    ],
  },
};
