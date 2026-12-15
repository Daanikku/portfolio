// Copy and numbers for the crispness-model figures. Every error is an RMSE in dB from
// docs/content/crispness-results.md: `train` on the 150 points, `cv` by 5-fold cross-validation.
import type { Locale } from '../../i18n';
import { nearest, polynomial, tree } from '../../lib/regression';
import { SAMPLES } from '../crispness-samples';

const line = polynomial(SAMPLES, 1);
const cubic = polynomial(SAMPLES, 3);
const knn = nearest(SAMPLES, 3);
const cart = tree(SAMPLES, 5);

const ERR = {
  line: { train: 1.303, cv: 1.317 },
  cubic: { train: 1.05, cv: 1.071 },
  knn: { train: 0.9, cv: 1.238 },
  tree: { train: 0.841, cv: 1.397 },
  forest: { train: 0.679, cv: 1.313 },
  svr: { train: 12.299, cv: 11.094 },
  net: { train: 1.068 },
};
/** Least squares on the 150 points, degree 1 to 5. */
const BY_DEGREE = [1.302, 1.292, 1.05, 1.048, 1.046];
const db = (n: number) => n.toFixed(2);

const es = {
  fit: {
    title: '150 rodajas, y lo que predice cada modelo',
    label: 'Crocancia medida en 150 rodajas, en decibelios, según la temperatura de horneado',
    group: 'Modelo',
    axis: 'dB, pico al romper',
    train: 'error al entrenar',
    cv: 'error al validar',
    points: SAMPLES,
    models: [
      {
        name: 'recta',
        curve: line,
        ...ERR.line,
        note: 'Se queda corta: no sigue la curva en S de los datos.',
      },
      {
        name: 'cúbico',
        curve: cubic,
        ...ERR.cubic,
        note: 'Sigue la forma de los datos y acierta casi igual con puntos que no ha visto.',
      },
      {
        name: 'knn',
        curve: knn,
        ...ERR.knn,
        note: 'Persigue el ruido de cada medición. Con puntos nuevos falla más.',
      },
      {
        name: 'árbol',
        curve: cart,
        ...ERR.tree,
        note: 'Memoriza por escalones. Es de los mejores al entrenar y peor que la recta al validar.',
      },
    ],
    start: 1,
  },
  measure: {
    title: 'Cómo se midió cada punto',
    steps: [
      { name: 'cortar', text: 'rodaja de 2 mm, con un poco de aceite' },
      { name: 'hornear', text: '15 min en freidora de aire, de 80 a 185 °C' },
      { name: 'romper', text: 'a 2 cm del micrófono del celular' },
      { name: 'medir', text: 'el pico de volumen, en dB' },
    ],
  },
  ranges: {
    title: 'El orden cambia al validar',
    from: 'error con los datos de entrenamiento',
    to: 'error con datos no vistos',
    rows: [
      { name: 'polinomio cúbico', ...ERR.cubic, best: true },
      { name: 'knn (k = 3)', ...ERR.knn },
      { name: 'random forest', ...ERR.forest },
      { name: 'recta (línea base)', ...ERR.line },
      { name: 'árbol (prof. 5)', ...ERR.tree },
    ],
    note: 'Error en dB. SVR queda fuera de la escala, con 11.09 dB: no logró ajustarse. La red neuronal no entró en la validación cruzada.',
  },
  degrees: {
    title: 'Por qué grado 3',
    bars: BY_DEGREE.map((value, i) => ({ name: `grado ${i + 1}`, value, on: i === 2 })),
    note: 'Error de entrenamiento en dB. Del grado 3 en adelante casi no mejora.',
  },
  models: {
    title: 'Los 8 modelos',
    cols: [
      { label: 'familia', minor: true },
      { label: 'modelo' },
      { label: 'configuración' },
      { label: 'entrena', num: true },
      { label: 'valida', num: true },
    ],
    rows: [
      ['polinomio', 'recta', 'fórmula cerrada, Cov/Var. La línea base', ERR.line],
      ['polinomio', 'mínimos cuadrados', 'grado 1 a 5, aquí el 3', ERR.cubic],
      ['polinomio', 'polyfit', 'grado 1 a 5, aquí el 3', ERR.cubic],
      ['vecinos', 'knn', 'k = 3', ERR.knn],
      ['árboles', 'árbol de decisión', 'profundidad 5', ERR.tree],
      ['árboles', 'random forest', '100 árboles', ERR.forest],
      ['núcleo', 'svr (rbf)', 'C = 10⁸, ε = 10⁻⁷', ERR.svr],
      ['red', 'red neuronal', 'desde cero en NumPy, 5.000 épocas', ERR.net],
    ].map((r) => modelRow(r as ModelRow, 'sin medir')),
    note: 'Error RMSE en dB: menos es mejor.',
  },
  change: {
    title: 'La próxima versión',
    before: 'hoy',
    after: 'siguiente',
    rows: [
      ['los mismos 150 puntos para entrenar y evaluar', 'datos de prueba aparte, en la propia app'],
      ['la app reporta solo el error de entrenamiento', 'los dos errores, uno junto al otro'],
      ['una ruptura por rodaja', 'varias rupturas, menos ruido del micrófono'],
    ] as [string, string][],
  },
};

type ModelRow = [string, string, string, { train: number; cv?: number }];
function modelRow([family, name, setup, e]: ModelRow, missing: string) {
  const tone = e.cv === ERR.cubic.cv ? ('accent' as const) : undefined;
  const bad = e.cv === ERR.svr.cv ? ('bad' as const) : undefined;
  return [
    family,
    { text: name, tone: 'strong' as const },
    setup,
    { text: db(e.train), tone: bad },
    { text: e.cv ? db(e.cv) : missing, tone: tone ?? bad },
  ];
}

const en: typeof es = {
  fit: {
    ...es.fit,
    title: '150 slices, and what each model predicts',
    label: 'Crispness of 150 slices, in decibels, against the baking temperature',
    group: 'Model',
    axis: 'dB, peak of the snap',
    train: 'training error',
    cv: 'validation error',
    models: [
      {
        name: 'line',
        curve: line,
        ...ERR.line,
        note: "Falls short: it can't follow the S-curve in the data.",
      },
      {
        name: 'cubic',
        curve: cubic,
        ...ERR.cubic,
        note: "Follows the shape of the data and does almost as well on points it hasn't seen.",
      },
      {
        name: 'knn',
        curve: knn,
        ...ERR.knn,
        note: 'Chases the noise in each measurement. It misses more on new points.',
      },
      {
        name: 'tree',
        curve: cart,
        ...ERR.tree,
        note: 'Memorises in steps. Among the best in training, worse than the line in validation.',
      },
    ],
  },
  measure: {
    title: 'How each point was measured',
    steps: [
      { name: 'slice', text: '2 mm thick, with a little oil' },
      { name: 'bake', text: '15 min in an air fryer, 80 to 185 °C' },
      { name: 'snap', text: '2 cm from a phone microphone' },
      { name: 'measure', text: 'the peak loudness, in dB' },
    ],
  },
  ranges: {
    title: 'The ranking changes under validation',
    from: 'error on the training data',
    to: 'error on unseen data',
    rows: [
      { name: 'cubic polynomial', ...ERR.cubic, best: true },
      { name: 'knn (k = 3)', ...ERR.knn },
      { name: 'random forest', ...ERR.forest },
      { name: 'line (baseline)', ...ERR.line },
      { name: 'tree (depth 5)', ...ERR.tree },
    ],
    note: "Error in dB. SVR is off the scale at 11.09 dB: it didn't fit the data. The neural network wasn't part of the cross-validation.",
  },
  degrees: {
    title: 'Why degree 3',
    bars: BY_DEGREE.map((value, i) => ({ name: `degree ${i + 1}`, value, on: i === 2 })),
    note: 'Training error in dB. Past degree 3 it barely improves.',
  },
  models: {
    title: 'The 8 models',
    cols: [
      { label: 'family', minor: true },
      { label: 'model' },
      { label: 'setup' },
      { label: 'train', num: true },
      { label: 'validate', num: true },
    ],
    rows: [
      ['polynomial', 'line', 'closed form, Cov/Var. The baseline', ERR.line],
      ['polynomial', 'least squares', 'degree 1 to 5, here 3', ERR.cubic],
      ['polynomial', 'polyfit', 'degree 1 to 5, here 3', ERR.cubic],
      ['neighbours', 'knn', 'k = 3', ERR.knn],
      ['trees', 'decision tree', 'depth 5', ERR.tree],
      ['trees', 'random forest', '100 trees', ERR.forest],
      ['kernel', 'svr (rbf)', 'C = 10⁸, ε = 10⁻⁷', ERR.svr],
      ['network', 'neural network', 'from scratch in NumPy, 5,000 epochs', ERR.net],
    ].map((r) => modelRow(r as ModelRow, 'not run')),
    note: 'RMSE in dB: lower is better.',
  },
  change: {
    title: 'The next version',
    before: 'today',
    after: 'next',
    rows: [
      ['the same 150 points to train and to score', 'a separate test set, in the app itself'],
      ['the app reports training error only', 'both errors, side by side'],
      ['one snap per slice', 'several snaps, less microphone noise'],
    ],
  },
};

export const crispness: Record<Locale, typeof es> = { en, es };
