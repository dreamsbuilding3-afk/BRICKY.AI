// Courbe d'évolution sobre (prix au m² par année, etc.), utilisée dans les analyses et la page d'exemple.
// Un trait fin, un léger dégradé dessous, des points discrets et la valeur de chaque année en dessous :
// pas de barres, pas de halo. La courbe se trace une seule fois à l'affichage (sauf mouvement réduit).
// Le tracé est en SVG étiré (preserveAspectRatio="none", trait non déformé), les points sont en HTML
// placés en pourcentage pour rester bien ronds à toutes les largeurs.

export type TrendPoint = { key: string; label: string; value: number; display: string };

const W = 1000;
const H = 300;
const PAD_TOP = 26;
const PAD_BOTTOM = 18;

// Interpolation monotone (Fritsch-Carlson) : la courbe passe par chaque point sans jamais
// dépasser les valeurs réelles entre deux années.
function monotonePath(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n < 2) return "";
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let p = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (xs[i + 1] - xs[i]) / 3;
    p += ` C${xs[i] + h},${ys[i] + m[i] * h} ${xs[i + 1] - h},${ys[i + 1] - m[i + 1] * h} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return p;
}

export function TrendChart({ points, ariaLabel, unit = "" }: { points: TrendPoint[]; ariaLabel: string; unit?: string }) {
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || max || 1;
  const lo = min - span * 0.35;
  const hi = max + span * 0.08;
  const n = points.length;
  // Une demi-colonne de marge de chaque côté : chaque point est centré au-dessus de son année.
  const xPct = (i: number) => ((i + 0.5) / n) * 100;
  const yAbs = (v: number) => PAD_TOP + (1 - (v - lo) / (hi - lo)) * (H - PAD_TOP - PAD_BOTTOM);
  const xs = points.map((_, i) => (xPct(i) / 100) * W);
  const ys = points.map((p) => yAbs(p.value));
  const line = monotonePath(xs, ys);
  const area = `${line} L${xs[n - 1]},${H} L${xs[0]},${H} Z`;
  const last = n - 1;

  return (
    <figure className="tc" role="img" aria-label={ariaLabel}>
      <div className="tc-plot">
        <svg className="tc-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="tc-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--accent)" stopOpacity=".13" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} className="tc-grid" x1="0" x2={W} y1={PAD_TOP + g * (H - PAD_TOP - PAD_BOTTOM)} y2={PAD_TOP + g * (H - PAD_TOP - PAD_BOTTOM)} vectorEffect="non-scaling-stroke" />
          ))}
          {xs.map((x, i) => (
            <line key={i} className="tc-stem" x1={x} x2={x} y1={ys[i]} y2={H} vectorEffect="non-scaling-stroke" />
          ))}
          <path className="tc-area" d={area} fill="url(#tc-fade)" />
          <path className="tc-line" d={line} pathLength={1} vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map((p, i) => (
          <span
            key={p.key}
            className={"tc-dot" + (i === last ? " tc-dot-last" : "")}
            style={{ left: `${xPct(i)}%`, top: `${(ys[i] / H) * 100}%` }}
            title={`${p.label} : ${p.display}${unit}`}
          >
            {i === last ? <b className="tc-tip">{p.display}{unit}</b> : null}
          </span>
        ))}
      </div>
      <div className="tc-axis" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden="true">
        {points.map((p, i) => (
          <div key={p.key} className={i === last ? "is-last" : undefined}>
            <span>{p.label}</span>
            <b>{p.display}</b>
          </div>
        ))}
      </div>
    </figure>
  );
}
