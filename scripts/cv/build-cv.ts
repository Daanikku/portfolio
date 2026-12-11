// Generates public/cv/cv-en.pdf and public/cv/cv-es.pdf from the content below, laid out like
// docs/content/references/Resume.pdf (one Letter page, serif, small-caps section rules).
// Run: pnpm gen:cv  (needs Playwright's Chromium). No phone number, on purpose: the site is public.
import { chromium } from '@playwright/test';

type Entry = { title: string; tags?: string; when: string; bullets: string[] };
type Cv = {
  lang: 'en' | 'es';
  summaryH: string;
  summary: string;
  experienceH: string;
  experience: Entry[];
  educationH: string;
  education: { school: string; place: string; degree: string; when: string };
  projectsH: string;
  projects: Entry[];
  skillsH: string;
  skills: [string, string][];
  certsH: string;
  certs: [string, string, string][];
};

const contact = [
  ['cardonamu.daniel@proton.me', 'mailto:cardonamu.daniel@proton.me'],
  [
    'linkedin.com/in/daniel-andres-cardona-muñoz-9a4675407',
    'https://www.linkedin.com/in/daniel-andres-cardona-muñoz-9a4675407',
  ],
  ['github.com/daanikku', 'https://github.com/daanikku'],
];

const en: Cv = {
  lang: 'en',
  summaryH: 'Summary',
  summary:
    'Final-year Systems Engineering student and software engineering intern, focused on software engineering and applied AI: AI agents, software architecture and intelligent systems. Hands-on with backend development in TypeScript, NestJS and Odoo, Python, and machine learning. Expected graduation: July 2027.',
  experienceH: 'Experience',
  experience: [
    {
      title: 'Software Engineering Intern',
      tags: 'Home Power Colombia SAS · Medellín',
      when: 'September 2026 – Present',
      bullets: [
        'Backend development and maintenance with TypeScript, NestJS and Odoo.',
        'AI governance initiative for the secure, standardised and responsible adoption of AI in the software development lifecycle.',
        'Designing and building an AI agent harness with a custom runtime for controlled agent execution and governance.',
      ],
    },
  ],
  educationH: 'Education',
  education: {
    school: 'Universidad Católica Luis Amigó',
    place: 'Medellín, Colombia',
    degree: 'Systems Engineering',
    when: 'January 2022 – July 2027 (expected)',
  },
  projectsH: 'Academic and Personal Projects',
  projects: [
    {
      title: 'Snake Pixel Art',
      tags: 'Python, Pygame',
      when: 'February 2026 – September 2026',
      bullets: [
        'Classic Snake game in Python and Pygame with an MVC architecture and strict separation between logic, rendering and controllers.',
        'Linear congruential generator (LCG) implemented from scratch, fully replacing Python’s random module as a low-level exercise.',
        'Weighted spawn probabilities and time-limited power-ups that change gameplay in real time.',
      ],
    },
    {
      title: 'Predictive Modelling of Food Texture',
      tags: 'Pandas, NumPy, Scikit-Learn',
      when: 'March 2026 – June 2026',
      bullets: [
        'Interactive Python desktop app (Tkinter) that predicts the crispness of potato slices from baking temperature.',
        'Data pipeline in Pandas and NumPy with polynomial features and normalisation.',
        'Trained and compared 8 statistical and machine learning models (SVR, Random Forest, Decision Tree, KNN, polynomial regression and a custom neural network) by MSE and RMSE.',
      ],
    },
  ],
  skillsH: 'Technical Skills',
  skills: [
    ['Languages', 'Python, TypeScript, C#'],
    ['Backend', 'NestJS, Odoo'],
    ['AI', 'LLMs, AI agents, Model Context Protocol (MCP), RAG'],
    ['Tools', 'AWS, Git/GitHub, Unity, VS Code, Visual Studio'],
    ['Libraries', 'Pandas, NumPy, Matplotlib, Scikit-Learn, Pygame'],
    ['Environments', 'Linux (Debian, Arch)'],
    ['Languages spoken', 'Spanish (native), English B1'],
  ],
  certsH: 'Certifications',
  certs: [
    ['Google AI Essentials', 'Google AI', '2026'],
    ['Cloud Foundations', 'Amazon Web Services', '2025'],
    ['B1 English Certification', 'EF Standard English Test', '2026'],
  ],
};

const es: Cv = {
  lang: 'es',
  summaryH: 'Resumen profesional',
  summary:
    'Estudiante de 10.º semestre de Ingeniería de Sistemas con sólida formación en desarrollo de software y análisis de datos. Conocimiento práctico de arquitectura de software, Python, y modelado predictivo, con experiencia en el desarrollo de algoritmos de Machine Learning y lógica de programación. Practicante de ingeniería de software, orientado a aportar valor técnico en la resolución de problemas y creación de soluciones tecnológicas.',
  experienceH: 'Experiencia',
  experience: [
    {
      title: 'Aprendiz de Sistemas',
      tags: 'Home Power Colombia SAS · Medellín',
      when: 'Septiembre 2026 – Presente',
      bullets: [
        'Desarrollo y mantenimiento de backend con TypeScript, NestJS y Odoo.',
        'Iniciativa de gobernanza de IA para la adopción segura, estandarizada y responsable de la IA en el ciclo de desarrollo de software.',
        'Diseño y desarrollo de un arnés de agentes de IA con un entorno de ejecución propio para su ejecución controlada y gobernanza.',
      ],
    },
  ],
  educationH: 'Educación',
  education: {
    school: 'Universidad Católica Luis Amigó',
    place: 'Medellín, Colombia',
    degree: 'Ingeniería de Sistemas',
    when: 'Enero 2022 – Presente',
  },
  projectsH: 'Proyectos Académicos y Personales',
  projects: [
    {
      title: 'Snake Pixel Art',
      tags: 'Python, PyGame',
      when: 'Febrero 2026 – Septiembre 2026',
      bullets: [
        'Desarrollo del clásico videojuego Snake en Python y Pygame, aplicando una arquitectura MVC con separación estricta entre lógica, renderizado y controladores.',
        'Implementación desde cero de un generador de números aleatorios por congruencia lineal (LCG), sustituyendo por completo el módulo ‘random’ de Python como ejercicio de implementación de bajo nivel.',
        'Diseño de un sistema con probabilidades de aparición ponderadas y ventajas de duración limitada que alteran la jugabilidad en tiempo real.',
      ],
    },
    {
      title: 'Modelado Predictivo para la Textura en Alimentos',
      tags: 'Pandas, NumPy, Scikit-Learn',
      when: 'Marzo 2026 – Junio 2026',
      bullets: [
        'Desarrollo de una aplicación de escritorio interactiva en Python con Tkinter para la predicción de crocancia en alimentos.',
        'Implementación de un flujo de procesamiento de datos utilizando Pandas y NumPy con transformación polinomial y normalización de variables.',
        'Entrenamiento y comparación de 8 modelos estadísticos y de Machine Learning (SVR, Random Forest, Decision Trees, KNN, Regresión Polinomial y una Red Neuronal personalizada) para evaluar el ajuste mediante métricas MSE y RMSE.',
      ],
    },
  ],
  skillsH: 'Habilidades técnicas',
  skills: [
    ['Lenguajes', 'Python, C#, TypeScript'],
    ['Herramientas de Desarrollo', 'AWS, Git/Github, Unity, VS Code, Visual Studio'],
    ['Librerías', 'Pandas, NumPy, Matplotlib, Scikit-Learn, PyGame'],
    ['Entornos', 'Linux (Debian, Arch)'],
    ['Idiomas', 'Inglés B1'],
  ],
  certsH: 'Certificados',
  certs: [
    ['Google AI Essentials', 'Google AI', '2026'],
    ['Cloud Foundations', 'Amazon Web Services', '2025'],
    ['B1 English Certification', 'EF Standard English Test', '2026'],
  ],
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function entry(e: Entry): string {
  return `<div class="e"><div class="row"><span><b>${esc(e.title)}</b>${
    e.tags ? ` | <i>${esc(e.tags)}</i>` : ''
  }</span><span>${esc(e.when)}</span></div><ul>${e.bullets
    .map((b) => `<li>${esc(b)}</li>`)
    .join('')}</ul></div>`;
}

function html(cv: Cv): string {
  const ed = cv.education;
  return `<!doctype html><html lang="${cv.lang}"><head><meta charset="utf-8"><style>
  @page { size: Letter; margin: 0.5in 0.55in; }
  body { font: 10.4pt/1.3 "Latin Modern Roman", "CMU Serif", "Liberation Serif", serif; color: #000; margin: 0; }
  h1 { font-size: 24pt; font-weight: 700; text-align: center; margin: 0 0 2pt; }
  .contact { text-align: center; font-size: 9.6pt; }
  .contact a { color: #000; }
  h2 { font-variant: small-caps; font-weight: 400; font-size: 12.5pt; border-bottom: 0.6pt solid #000; margin: 11pt 0 4pt; padding-bottom: 1pt; }
  .row { display: flex; justify-content: space-between; gap: 12pt; }
  .e { margin: 0 0 5pt 10pt; }
  .sub { margin-left: 10pt; }
  ul { margin: 1pt 0 0 0; padding-left: 26pt; font-size: 10pt; }
  li { margin: 0.5pt 0; }
  p { margin: 0; }
  .skills { margin-left: 10pt; }
  .certs .row { margin-left: 10pt; }
</style></head><body>
  <h1>Daniel Andres Cardona Muñoz</h1>
  <div class="contact">${contact.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(' | ')}</div>
  <h2>${esc(cv.summaryH)}</h2><p>${esc(cv.summary)}</p>
  <h2>${esc(cv.experienceH)}</h2>${cv.experience.map(entry).join('')}
  <h2>${esc(cv.educationH)}</h2>
  <div class="sub"><div class="row"><b>${esc(ed.school)}</b><span>${esc(ed.place)}</span></div>
  <div class="row"><i>${esc(ed.degree)}</i><i>${esc(ed.when)}</i></div></div>
  <h2>${esc(cv.projectsH)}</h2>${cv.projects.map(entry).join('')}
  <h2>${esc(cv.skillsH)}</h2>
  <div class="skills">${cv.skills.map(([k, v]) => `<div><b>${esc(k)}</b>: ${esc(v)}</div>`).join('')}</div>
  <h2>${esc(cv.certsH)}</h2>
  <div class="certs">${cv.certs
    .map(
      ([n, by, y]) =>
        `<div class="row"><span><b>${esc(n)}</b> – ${esc(by)}</span><span>${y}</span></div>`,
    )
    .join('')}</div>
</body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const cv of [en, es]) {
  await page.setContent(html(cv), { waitUntil: 'load' });
  await page.pdf({
    path: `public/cv/cv-${cv.lang}.pdf`,
    format: 'Letter',
    preferCSSPageSize: true,
  });
  console.log(`public/cv/cv-${cv.lang}.pdf`);
}
await browser.close();
