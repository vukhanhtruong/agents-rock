// Client-facing figures derived from estimation.json — the proposal never
// invents a number. The range is the estimate's own presented range, so the
// proposal and the workbook always quote the same figures. Milestone splits
// follow the roadmap's effort shares; there are no durations, because the
// estimate produces none.
export const round100 = (n) => Math.round(n / 100) * 100;
export const formatMoney = (n) => `$${n.toLocaleString('en-US')}`;

const split = (cost, share) => ({ low: round100(cost.low * share), high: round100(cost.high * share) });

// The rows sit above a bold Total line the client reads against them, so
// they must add up to it exactly: every milestone but the last is its share
// rounded to $100, and the last takes whatever remains (R59).
function splitCosts(cost, roadmap) {
  if (roadmap.length === 0) return [];
  const heads = roadmap.slice(0, -1).map((b) => split(cost, b.share));
  const taken = (bound) => heads.reduce((sum, c) => sum + c[bound], 0);
  return [...heads, { low: cost.low - taken('low'), high: cost.high - taken('high') }];
}

// One estimate, one price: a scored estimate prices itself; an agentic one
// (no scored features) is quoted at its Ballpark v2 workbook's figures
// (workbook.mjs). A workbook beside a scored estimate would be a second price.
function pickPrice(price, workbookPrice) {
  const priced = Boolean(price) && price.p50 !== 0;
  if (priced && workbookPrice) {
    throw new Error('estimate is already priced (scored features) — quote its own price, not a workbook');
  }
  if (priced) return { price, source: 'estimation' };
  if (workbookPrice) return { price: workbookPrice, source: 'workbook' };
  throw new Error('estimate is not priced (no scored features) — a proposal cannot quote it; '
    + 'an agentic estimate is quoted from its recalculated Ballpark v2 workbook (--workbook)');
}

// Each feature's share of the presented range, by its point estimate, grouped
// by system; the shares are not shown, only the dollar splits (R59 rounding).
function featureSplits(estimation, cost) {
  const named = new Map((estimation.inputs?.features ?? []).map((f) => [f.id, f]));
  // A workflow estimate with feature groups prices each group once; a member
  // feature's point is an equal share of its group's.
  const groups = estimation.computed.groups ?? {};
  const pointOf = (f) => (f.group && groups[f.group] ? groups[f.group].point / groups[f.group].members.length : f.point);
  const feats = Object.entries(estimation.computed.features ?? {}).filter(([, f]) => pointOf(f) > 0)
    .map(([id, f]) => ({ name: f.name ?? named.get(id)?.name ?? id, group: f.system ?? named.get(id)?.system ?? null, point: pointOf(f) }));
  const total = feats.reduce((s, f) => s + f.point, 0);
  if (!total) return [];
  const costs = splitCosts(cost, feats.map((f) => ({ share: f.point / total })));
  return feats.map((f, i) => ({ name: f.name, group: f.group, cost: costs[i] }));
}

// The figures a proposal may quote. With price-source.json (priceSource,
// already read by price-source.mjs) those win: one proposal, one price source.
export function deriveFigures(estimation, { workbookPrice, priceSource } = {}) {
  if (priceSource) return priceSource;
  const { roadmap } = estimation.computed;
  const { price, source } = pickPrice(estimation.computed.price, workbookPrice);
  const cost = { low: price.presentLow, high: price.presentHigh };
  const bands = roadmap ?? [];
  const costs = splitCosts(cost, bands);
  return {
    cost,
    singleNumber: price.singleNumber,
    source,
    headline: [cost.low, cost.high],
    milestones: bands.map((b, i) => ({ name: b.milestone, cost: costs[i], share: b.share })),
    features: source === 'estimation' ? featureSplits(estimation, cost) : [],
  };
}

// Every dollar amount the figures hold (shares and counts are not amounts).
export function amountsOf(figures) {
  const out = new Set();
  const walk = (v, key) => {
    if (typeof v === 'number' && key !== 'share' && Number.isInteger(v)) out.add(v);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
  };
  walk(figures, '');
  return out;
}
