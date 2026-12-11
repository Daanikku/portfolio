export const site = {
  name: 'Daniel Cardona',
  handle: 'daanikku',
  email: 'cardonamu.daniel@proton.me',
  github: 'https://github.com/daanikku',
  linkedin: 'https://www.linkedin.com/in/daniel-andres-cardona-muñoz-9a4675407',
} as const;

export const cvPath = (locale: 'en' | 'es') => `/cv/cv-${locale}.pdf`;
