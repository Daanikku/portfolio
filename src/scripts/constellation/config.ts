// What the page hands the scene (Constellation.astro, `data-config`).
import type { SectionId } from '../../components/types';
import type { Arm } from '../../data/constellation';
import type { OrbitKind } from './layout';

export type Config = {
  sections: SectionId[];
  /** Each section's bullet glyph, in `sections` order. */
  marks: string[];
  /** Each section's name, in `sections` order: the word at its galaxy's centre. */
  names: string[];
  /** What each section holds (`19 tools in 5 areas`): the kicker of its window's head. */
  heads: Record<SectionId, string>;
  /** The kicker of the about window's head, where there is room for it. */
  aboutRole: string;
  galaxies: Record<SectionId, Arm[]>;
  /** The galaxies that always show their arms as categories, however few systems they hold. */
  categorised: SectionId[];
  /** Project id → the tool ids in its stack (the links between projects and tools). */
  uses: Record<string, string[]>;
  /** Tool id → its label. */
  tools: Record<string, string>;
  /** A system's or planet's label → its logo's URL (tools, and orgs of the experience). */
  icons: Record<string, string>;
  /** The initials of an org without a logo, by its role's label (others: `initials`). */
  orgs: Record<string, string>;
  /** An experience's label → its parts: its window's head says each on its own. */
  roles: Record<string, { role: string; org: string; years: string; kind: string }>;
  /** The labels in `icons` drawn as a silhouette in the accent (the skills); the rest
   * (the orgs) keep their own colours. */
  mono: string[];
  hrefs: Record<SectionId, string>;
  /** The locale's root (`/en/`) and the projects with a case study: the reader window's pages. */
  base: string;
  projects: string[];
  /** `cats`: the panel's back button while a category of a crowded galaxy is open. */
  copy: {
    /** The label of the link from a system's window to its section's. */
    go: Record<SectionId, string>;
    cats: string;
    kinds: Record<OrbitKind, string>;
  };
};
