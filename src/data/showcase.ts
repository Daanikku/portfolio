// Evidence blocks for a project, keyed by its translationKey. The project's MDX imports them.
// Every number comes from docs/content/crispness-results.md (a rerun of the original repo).
import type { EvalRunProps, Stat } from '../components/types';

export type Showcase = {
  evalRun: EvalRunProps;
  stats: { en: Stat[]; es: Stat[] };
};

export const showcase: Record<string, Showcase> = {
  'crispness-model': {
    evalRun: {
      suite: 'crispness-5fold',
      n: 150,
      baseline: 'baseline = linear regression · rmse in dB, 5-fold cross-validation',
      bars: [
        { label: 'cubic r²', value: 0.976 },
        { label: 'knn r²', value: 0.969 },
        { label: 'rf r²', value: 0.965 },
      ],
      rows: [
        { metric: 'cubic polynomial', baseline: '1.317', v2: '1.071', delta: '−19%', good: true },
        { metric: 'knn (k=3)', baseline: '1.317', v2: '1.238', delta: '−6%', good: true },
        { metric: 'random forest', baseline: '1.317', v2: '1.313', delta: '−0.3%', good: true },
        { metric: 'decision tree', baseline: '1.317', v2: '1.397', delta: '+6%', good: false },
        { metric: 'svr (rbf)', baseline: '1.317', v2: '11.094', delta: '+742%', good: false },
      ],
    },
    stats: {
      en: [
        { value: '150', label: 'measurements, 80–185 °C' },
        { value: '8', label: 'models compared' },
        { value: '1.07 dB', label: 'best cross-validated RMSE' },
      ],
      es: [
        { value: '150', label: 'mediciones, 80–185 °C' },
        { value: '8', label: 'modelos comparados' },
        { value: '1.07 dB', label: 'mejor RMSE con validación cruzada' },
      ],
    },
  },
};
