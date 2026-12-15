// Copy for the agent-harness figures. The three calls are illustrative, and the page says so.
import type { Locale } from '../../i18n';

const es = {
  loop: {
    title: 'Qué pasa con cada llamada',
    group: 'Llamada de ejemplo',
    model: { name: 'modelo', text: 'elige una herramienta' },
    policy: { name: 'política', text: 'revisa antes de ejecutar' },
    outcomes: [
      { name: 'permitir', text: 'herramienta por MCP' },
      { name: 'preguntar', text: 'aprueba una persona' },
      { name: 'rechazar', text: 'no se ejecuta' },
    ],
    trace: 'traza de la ejecución',
    example: 'ejemplo',
    fields: ['prompt', 'herramienta', 'argumentos', 'decisión', 'resultado'],
    /** One call per outcome, in the order of `outcomes`; its values follow `fields`. */
    calls: [
      {
        name: 'leer un archivo',
        values: [
          '«resume el README»',
          'read_file',
          'README.md',
          'permitida',
          'el contenido vuelve al modelo',
        ],
      },
      {
        name: 'publicar un cambio',
        values: [
          '«sube el arreglo»',
          'git_push',
          'main',
          'espera a una persona',
          'se ejecuta solo si la persona aprueba',
        ],
      },
      {
        name: 'borrar la base',
        values: [
          '«limpia el entorno»',
          'run_sql',
          'DROP TABLE users',
          'rechazada',
          'no se ejecuta, y el modelo recibe el motivo',
        ],
      },
    ],
    start: 1,
  },
  needs: {
    title: 'Lo que pide un equipo, y quién lo resuelve',
    cols: [{ label: 'necesidad' }, { label: 'pieza' }, { label: 'cómo' }],
    rows: needs([
      ['permisos claros', 'políticas', 'permite, rechaza o pregunta antes de ejecutar'],
      [
        'ejecuciones reproducibles',
        'runtime + trazas',
        'nada corre fuera del ciclo, y todo se puede repetir',
      ],
      ['registro de auditoría', 'trazas', 'prompt, herramienta, argumentos, resultado y tiempos'],
      ['sin atarse a un proveedor', 'mcp', 'las herramientas no dependen de un solo modelo'],
    ]),
  },
  roadmap: {
    title: 'En este orden',
    steps: [
      { name: 'ciclo y políticas', text: 'con un conjunto pequeño de herramientas' },
      { name: 'trazas', text: 'y un visor de ejecuciones' },
      { name: 'evaluaciones', text: 'tareas fijas: ¿termina sin salirse de las políticas?' },
      { name: 'repositorio público' },
    ],
  },
};

function needs(rows: [string, string, string][]) {
  return rows.map(([need, piece, how]) => [
    { text: need, tone: 'strong' as const },
    { text: piece, tone: 'accent' as const },
    how,
  ]);
}

const en: typeof es = {
  loop: {
    title: 'What happens to each call',
    group: 'Example call',
    model: { name: 'model', text: 'picks a tool' },
    policy: { name: 'policy', text: 'checks before it runs' },
    outcomes: [
      { name: 'allow', text: 'tool over MCP' },
      { name: 'ask', text: 'a person approves' },
      { name: 'deny', text: "doesn't run" },
    ],
    trace: 'run trace',
    example: 'example',
    fields: ['prompt', 'tool', 'arguments', 'decision', 'result'],
    calls: [
      {
        name: 'read a file',
        values: [
          '“summarise the README”',
          'read_file',
          'README.md',
          'allowed',
          'the contents go back to the model',
        ],
      },
      {
        name: 'publish a change',
        values: [
          '“push the fix”',
          'git_push',
          'main',
          'waiting for a person',
          'runs only if the person approves',
        ],
      },
      {
        name: 'drop the database',
        values: [
          '“clean up the environment”',
          'run_sql',
          'DROP TABLE users',
          'denied',
          "doesn't run, and the model gets the reason",
        ],
      },
    ],
    start: 1,
  },
  needs: {
    title: 'What a team asks for, and what answers it',
    cols: [{ label: 'need' }, { label: 'piece' }, { label: 'how' }],
    rows: needs([
      ['clear permissions', 'policies', 'allow, deny or ask before running'],
      [
        'reproducible runs',
        'runtime + traces',
        'nothing runs outside the loop, and all of it replays',
      ],
      ['an audit trail', 'traces', 'prompt, tool, arguments, result and timing'],
      ['no vendor lock-in', 'mcp', "the tools don't depend on one model"],
    ]),
  },
  roadmap: {
    title: 'In this order',
    steps: [
      { name: 'loop and policies', text: 'with a small set of tools' },
      { name: 'traces', text: 'and a run viewer' },
      { name: 'evaluations', text: 'fixed tasks: does it finish within policy?' },
      { name: 'public repository' },
    ],
  },
};

export const harness: Record<Locale, typeof es> = { en, es };
