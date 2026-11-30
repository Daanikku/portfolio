// SAMPLE: replace the placeholders (email, profiles) in the content phase.
export const site = {
  name: 'Daniel Cardona',
  handle: 'daniel',
  email: 'hello@example.com',
  github: 'https://github.com/',
  linkedin: 'https://www.linkedin.com/',
} as const;

export const cvPath = (locale: 'en' | 'es') => `/cv/cv-${locale}.pdf`;
