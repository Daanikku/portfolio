# Crispness model: reproduced results

Source: https://github.com/Daanikku/crispness-predictive-model (`Main.py`, `datosmodelacion.csv`),
fetched 2026-12-11. Used by `src/data/showcase.ts` and `src/content/projects/*/crispness-model.mdx`.

## Method

- `Main.py` has **no train/test split**: "run all models" fits and scores every model on all 150
  points. So the first table is **in-sample error on all 150 points, no hold-out**, exactly like the app.
- Preprocessing as in `Main.py`: ML models use `PolynomialFeatures(3)` + `StandardScaler` on x;
  hyperparameters copied verbatim. The app's polyfit degree is a spinbox (1–5, default 1); the table
  uses degree 3 to match the ML features, and all degrees are listed below.
- Seeds fixed for repeatability (Random Forest / tree `random_state=0`, neural net `default_rng(0)`);
  the app does not seed them, so its numbers vary slightly between runs.
- The dataset has 150 rows over 106 distinct temperatures (80–185 °C), crispness 32.4–55.5 dB.
- A second script adds 5-fold cross-validation (shuffled, seed 0). It is **not** part of the app;
  it's there to check whether the in-sample winner generalises. The custom neural net is left out of it.

## In-sample (as the app computes it)

n=150  x: 80–185 °C  y: 32.43–55.53 dB  polyfit degree=3

| model | MSE | RMSE (dB) | R² |
|---|---|---|---|
| Random Forest (100) | 0.462 | 0.679 | 0.991 |
| Árbol (prof. 5) | 0.707 | 0.841 | 0.985 |
| KNN (k=3) | 0.809 | 0.900 | 0.983 |
| Mínimos cuadrados (g=3) | 1.103 | 1.050 | 0.977 |
| Polyfit (g=3) | 1.103 | 1.050 | 0.977 |
| Red neuronal (NumPy) | 1.140 | 1.068 | 0.977 |
| Varianza (baseline) | 1.697 | 1.303 | 0.965 |
| SVR (RBF) | 151.275 | 12.299 | -2.104 |

Least squares by degree: g1=1.302, g2=1.292, g3=1.050, g4=1.048, g5=1.046

## 5-fold cross-validation (added check)

| model | CV RMSE (dB) |
|---|---|
| Linear (baseline) | 1.317 |
| Polynomial g=3 | 1.071 |
| KNN (k=3) | 1.238 |
| SVR (RBF) | 11.094 |
| Árbol (prof. 5) | 1.397 |
| Random Forest (100) | 1.313 |

## Reading

- In-sample, Random Forest wins (RMSE 0.68 dB) and the decision tree is second: both mostly memorise
  the 150 points.
- Under cross-validation, the cubic polynomial wins (RMSE 1.07 dB, −19% vs the linear baseline at
  1.32 dB); Random Forest drops to the baseline and the tree is worse than it.
- SVR with `C=1e8, gamma=0.01, epsilon=1e-7` fails badly on these features (RMSE ≈ 11–12 dB).
- Headline used on the site: **best CV RMSE 1.07 dB, cubic polynomial**.

## Scripts

### repro.py

```python
"""Headless reproduction of Main.py's 'run all models' (crispness-predictive-model).
Same preprocessing and hyperparameters; seeds fixed (RF random_state=0, NN rng seed 0).
No train/test split, exactly like Main.py: every error is in-sample on all 150 points."""
import sys
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.neighbors import KNeighborsRegressor
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.svm import SVR
from sklearn.tree import DecisionTreeRegressor

GRADO = int(sys.argv[2]) if len(sys.argv) > 2 else 3
d = np.array(pd.read_csv(sys.argv[1]))
Xr, Yr = d[:, 0], d[:, 1]
Xps = StandardScaler().fit_transform(PolynomialFeatures(3, include_bias=False).fit_transform(Xr.reshape(-1, 1)))

def err(y, p):
    mse = np.sum((y - p) ** 2) / len(y)
    r2 = 1 - np.sum((y - p) ** 2) / np.sum((y - y.mean()) ** 2)
    return mse, np.sqrt(mse), r2

def varianza(X, Y):
    m = np.cov(X, Y)[0, 1] / np.var(X)
    return m * X + (Y.mean() - m * X.mean())

def poly(X, Y, g):
    return np.poly1d(np.polyfit(X, Y, g))(X)

def red(X, Y, seed=0):
    xn = (X - X.mean()) / X.std(); yn = (Y - Y.min()) / (Y.max() - Y.min())
    x2, x3 = xn ** 2, xn ** 3
    rng = np.random.default_rng(seed); b = rng.normal(0, 0.1, 4)
    sig = lambda z: 1 / (1 + np.exp(-z)); N = len(xn)
    for _ in range(5000):
        yp = sig(b[0] + b[1] * xn + b[2] * x2 + b[3] * x3)
        g = -(2 / N) * (yn - yp) * yp * (1 - yp)
        b -= 0.1 * np.array([g.sum(), (g * xn).sum(), (g * x2).sum(), (g * x3).sum()])
    return sig(b[0] + b[1] * xn + b[2] * x2 + b[3] * x3) * (Y.max() - Y.min()) + Y.min()

def fitpred(m):
    return m.fit(Xps, Yr).predict(Xps)

preds = {
    'Varianza (baseline)': varianza(Xr, Yr),
    f'Mínimos cuadrados (g={GRADO})': poly(Xr, Yr, GRADO),
    f'Polyfit (g={GRADO})': poly(Xr, Yr, GRADO),
    'KNN (k=3)': fitpred(KNeighborsRegressor(n_neighbors=3)),
    'SVR (RBF)': fitpred(SVR(kernel='rbf', C=1e8, gamma=0.01, epsilon=1e-7)),
    'Árbol (prof. 5)': fitpred(DecisionTreeRegressor(max_depth=5, random_state=0)),
    'Random Forest (100)': fitpred(RandomForestRegressor(n_estimators=100, random_state=0)),
    'Red neuronal (NumPy)': red(Xr, Yr),
}
print(f'n={len(Yr)}  x: {Xr.min():.0f}–{Xr.max():.0f} °C  y: {Yr.min():.2f}–{Yr.max():.2f} dB  polyfit degree={GRADO}\n')
print('| model | MSE | RMSE (dB) | R² |\n|---|---|---|---|')
for k, p in sorted(preds.items(), key=lambda kv: err(Yr, kv[1])[1]):
    mse, rmse, r2 = err(Yr, p)
    print(f'| {k} | {mse:.3f} | {rmse:.3f} | {r2:.3f} |')
print('\nLeast squares by degree:', ', '.join(f'g{g}={err(Yr, poly(Xr, Yr, g))[1]:.3f}' for g in range(1, 6)))
```

### cv.py

```python
"""5-fold CV (shuffled, seed 0) of the same models, for the 'what I'd change' note. Not part of Main.py."""
import sys, numpy as np, pandas as pd
from sklearn.model_selection import KFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.ensemble import RandomForestRegressor
from sklearn.neighbors import KNeighborsRegressor
from sklearn.svm import SVR
from sklearn.tree import DecisionTreeRegressor
from sklearn.linear_model import LinearRegression
d = np.array(pd.read_csv(sys.argv[1])); X, Y = d[:, :1], d[:, 1]
P = lambda m: make_pipeline(PolynomialFeatures(3, include_bias=False), StandardScaler(), m)
models = {'Linear (baseline)': LinearRegression(), 'Polynomial g=3': P(LinearRegression()),
  'KNN (k=3)': P(KNeighborsRegressor(3)), 'SVR (RBF)': P(SVR(kernel='rbf', C=1e8, gamma=0.01, epsilon=1e-7)),
  'Árbol (prof. 5)': P(DecisionTreeRegressor(max_depth=5, random_state=0)),
  'Random Forest (100)': P(RandomForestRegressor(100, random_state=0))}
print('| model | CV RMSE (dB) |\n|---|---|')
for k, m in models.items():
    e = []
    for tr, te in KFold(5, shuffle=True, random_state=0).split(X):
        p = m.fit(X[tr], Y[tr]).predict(X[te]); e.append(np.mean((Y[te] - p) ** 2))
    print(f'| {k} | {np.sqrt(np.mean(e)):.3f} |')
```

## Cross-validated R² (used for the EvalRun bars)

`1 − CV MSE / Var(y)` over the 150 points: linear 0.964 · cubic 0.976 · KNN 0.969 ·
Random Forest 0.965 · tree 0.960.
