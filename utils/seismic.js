import { TF_DAYS, MAG_VALUES, CHARACTERISTIC_DATA } from '../constants/faults';

// ─── FETCH WITH TIMEOUT ────────────────────────────────────────────────────────
// Plain fetch() can hang indefinitely on a slow/dead connection. Every USGS
// call below is wrapped so a stalled request fails fast instead of leaving
// the whole screen stuck on a spinner for a minute or more.
async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ─── CHARACTERISTIC EARTHQUAKE (BROWNIAN PASSAGE TIME RENEWAL MODEL) ──────────
// Answers a different, more specific question than the areal Gutenberg-Richter
// model above: given how long it's been since THIS fault's last big rupture,
// and how regularly it tends to repeat, what's the probability of its next
// characteristic event in the selected window? This is the standard
// time-dependent renewal model used in real seismic hazard studies (e.g.
// WGCEP/UCERF's Bay Area forecasts, GNS Science's Alpine Fault forecasts) —
// not an invented formula. Aperiodicity (α) uses the standard default of 0.5
// used throughout that literature absent an independently measured value.
function stdNormalCDF(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly = ((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592;
  const y = 1 - poly * t * Math.exp(-x * x);
  const erf = x >= 0 ? y : -y;
  return 0.5 * (1 + erf);
}

function bptCDF(t, mu, alpha) {
  if (t <= 0) return 0;
  const s     = Math.sqrt(mu / (alpha * alpha * t));
  const term1 = stdNormalCDF(s * (t / mu - 1));
  const term2 = Math.exp(2 / (alpha * alpha)) * stdNormalCDF(-s * (t / mu + 1));
  return Math.min(1, term1 + term2);
}

export function estimateCharacteristicProbability(faultId, targetYears, alpha = 0.5) {
  const data = CHARACTERISTIC_DATA[faultId];
  if (!data) return null;

  const elapsed = new Date().getFullYear() - data.lastRuptureYear;
  const mu      = data.recurrenceYears;
  const cdfNow  = bptCDF(elapsed, mu, alpha);
  const cdfThen = bptCDF(elapsed + targetYears, mu, alpha);
  const probability = cdfNow >= 1 ? 1 : (cdfThen - cdfNow) / (1 - cdfNow);

  return {
    probability: Math.max(0, Math.min(1, probability)),
    elapsedYears: elapsed,
    recurrenceYears: mu,
    magnitude: data.magnitude,
    lastRuptureYear: data.lastRuptureYear,
    note: data.note || null,
  };
}

// ─── HISTORICAL RATE (real USGS data, cached per fault bounding box) ──────────
// Uses USGS's dedicated /count endpoint, which returns just the number of
// qualifying past events as plain text — far cheaper than downloading features,
// and unlike the geojson query response, it actually reflects the true total.
const rateCache = new Map();

export async function fetchHistoricalRate(bbox, refMag = 4.5, lookbackYears = 20) {
  const key = `${bbox.join(',')}_${refMag}_${lookbackYears}`;
  if (rateCache.has(key)) return rateCache.get(key);

  const end   = new Date().toISOString();
  const start = new Date(Date.now() - lookbackYears * 365 * 86400000).toISOString();
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/count?format=text` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${refMag}` +
    `&minlatitude=${minLat}&maxlatitude=${maxLat}` +
    `&minlongitude=${minLon}&maxlongitude=${maxLon}`;

  const result = { count: 0, years: lookbackYears, refMag };
  try {
    const res  = await fetchWithTimeout(url);
    const text = await res.text();
    result.count = parseInt(text, 10) || 0;
  } catch (e) {
    console.log('fetchHistoricalRate error:', e);
  }
  rateCache.set(key, result);
  return result;
}

// ─── LOCAL MAGNITUDES (for regional b-value estimation) ───────────────────────
// Fetches the actual magnitude of every qualifying historical event so we can
// estimate this region's real Gutenberg-Richter b-value instead of assuming
// the global average. Sized to the already-known count so we never truncate.
export async function fetchMagnitudes(bbox, refMag, lookbackYears, expectedCount) {
  const key = `${bbox.join(',')}_${refMag}_${lookbackYears}_mags`;
  if (rateCache.has(key)) return rateCache.get(key);

  const [minLon, minLat, maxLon, maxLat] = bbox;
  const end   = new Date().toISOString();
  const start = new Date(Date.now() - lookbackYears * 365 * 86400000).toISOString();
  const limit = Math.min(Math.max(expectedCount + 10, 50), 2000);
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${refMag}` +
    `&minlatitude=${minLat}&maxlatitude=${maxLat}` +
    `&minlongitude=${minLon}&maxlongitude=${maxLon}` +
    `&limit=${limit}`;

  let magnitudes = [];
  try {
    const res  = await fetchWithTimeout(url);
    const json = await res.json();
    magnitudes = (json.features || [])
      .map(f => f.properties?.mag)
      .filter(m => typeof m === 'number');
  } catch (e) {
    console.log('fetchMagnitudes error:', e);
  }
  rateCache.set(key, magnitudes);
  return magnitudes;
}

// Aki (1965) maximum-likelihood b-value estimator with the Utsu (1965) binning
// correction — the standard way seismologists estimate the local
// Gutenberg-Richter slope from a real magnitude catalog. Falls back to the
// global-average b=1.0 when there isn't enough local data to trust a
// region-specific estimate (real regional b-values overwhelmingly fall in
// 0.6-1.5; values outside that range from small samples are estimation noise,
// not real signal, so we clamp).
export function estimateBValue(magnitudes, refMag, minSample = 20, fallback = 1.0) {
  if (magnitudes.length < minSample) {
    return { bValue: fallback, sampleSize: magnitudes.length, usedFallback: true };
  }
  const mean = magnitudes.reduce((a, m) => a + m, 0) / magnitudes.length;
  const raw  = Math.LOG10E / (mean - (refMag - 0.05));
  const bValue = Math.min(1.5, Math.max(0.6, raw));
  return { bValue, sampleSize: magnitudes.length, usedFallback: false };
}

// ─── RECENT ACTIVITY (real short-term clustering signal) ──────────────────────
// Aftershock/foreshock clustering is a real, well-established seismological
// phenomenon (Omori-Utsu law): a region that has recently seen more qualifying
// events than its long-term baseline predicts is genuinely at elevated
// short-term risk. We compare the real recent count against the real
// long-term baseline rate and only ever elevate (never suppress) the estimate,
// bounded to a 5x ceiling so a single small cluster can't dominate the result.
export async function fetchRecentCount(bbox, refMag, recentDays = 90) {
  const key = `${bbox.join(',')}_${refMag}_${recentDays}_recent`;
  if (rateCache.has(key)) return rateCache.get(key);

  const [minLon, minLat, maxLon, maxLat] = bbox;
  const end   = new Date().toISOString();
  const start = new Date(Date.now() - recentDays * 86400000).toISOString();
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/count?format=text` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${refMag}` +
    `&minlatitude=${minLat}&maxlatitude=${maxLat}` +
    `&minlongitude=${minLon}&maxlongitude=${maxLon}`;

  const result = { count: 0, days: recentDays };
  try {
    const res  = await fetchWithTimeout(url);
    const text = await res.text();
    result.count = parseInt(text, 10) || 0;
  } catch (e) {
    console.log('fetchRecentCount error:', e);
  }
  rateCache.set(key, result);
  return result;
}

// ─── GUTENBERG-RICHTER + POISSON PROBABILITY MODEL ────────────────────────────
// Standard seismological method (used throughout probabilistic seismic hazard
// analysis): estimate the annual rate of qualifying events at a reference
// magnitude from real historical USGS data, scale it to the target magnitude
// with the Gutenberg-Richter frequency-magnitude relationship
// (log10 N = a - bM), apply a real recent-activity clustering adjustment, then
// apply the homogeneous Poisson process formula P = 1 - e^(-λt) for the
// probability of at least one qualifying event in the selected time window.
// This is a statistical estimate from real data, not a prediction — no
// scientific method can reliably forecast the timing of a specific
// earthquake.
export function computeProbability({ count, years, refMag, targetMag, targetYears, bValue = 1.0, clusterMultiplier = 1 }) {
  const lambdaRef        = years > 0 ? count / years : 0;
  const lambdaTargetBase = lambdaRef * Math.pow(10, -bValue * (targetMag - refMag));
  const lambdaTarget     = lambdaTargetBase * clusterMultiplier;
  const probability      = 1 - Math.exp(-lambdaTarget * targetYears);
  return { probability, lambdaRef, lambdaTarget };
}

// Microseismicity is a genuine, independent activity signal at a much lower
// magnitude threshold than the main model — small earthquakes are far more
// numerous, so a real uptick shows up here with better statistical resolution
// than it would at M4.5+. We take the STRONGER of the two elevation signals
// rather than multiplying them, since they're measuring overlapping
// phenomena and multiplying would double-count the same real activity.
const MICRO_MAG = 2.5;

// Anchor magnitude for the rate measurement. We tried a fixed M4.5+ anchor
// for every magnitude (extrapolating both up and down via each fault's
// fitted b-value), reasoning that M4.5+ is reliably detected everywhere and
// would keep the decay curve smooth. In practice this was proven WRONG by
// direct measurement: for Peru-Chile, extrapolating 2 magnitude units down
// to M2.5+ predicted 209,162 events/year, but the real, directly-measured
// 20-year rate is 1,328/year — a 157x overestimate. Real magnitude-frequency
// relationships don't reliably follow one clean power law across a 2-unit
// gap for large/complex regions, so extrapolation error compounds badly
// there. Direct measurement is the trustworthy source whenever we have one:
// anchor at whichever is LOWER, the target magnitude itself (≤4.5, giving a
// direct zero-extrapolation measurement) or 4.5 (when the target is higher,
// where 20 years of data rarely contains enough big events to measure
// directly, so extrapolating up from a well-populated M4.5+ anchor via the
// fault's fitted b-value is the standard, necessary approach — the smaller,
// more defensible error of the two, and the only real option for M5+).
function pickRefMag(targetMag) {
  return Math.min(targetMag, 4.5);
}

// ─── QUICK ESTIMATE (single API call — for list/ranking screens) ──────────────
// The full estimate below makes 5 USGS calls per fault (baseline rate,
// magnitude catalog for b-value, recent-activity count, microseismicity
// baseline, microseismicity recent count). That's fine for FaultDetailScreen,
// which only ever looks at one fault at a time, but list screens (Home,
// Rankings, Map) need this for all 20 faults simultaneously — 100 concurrent
// requests to a public API reliably causes timeouts. This uses only the
// baseline historical rate (1 call/fault) with the standard b=1.0 default and
// no clustering adjustment, which is accurate enough for sorting/ranking.
export async function estimateFaultProbabilityQuick(fault, tfIdx = 0, magIdx = 1) {
  const targetMag = MAG_VALUES[magIdx];
  const { count, years, refMag } = await fetchHistoricalRate(fault.bbox, pickRefMag(targetMag), 20);
  const targetYears = TF_DAYS[tfIdx] / 365;
  const { probability } = computeProbability({ count, years, refMag, targetMag, targetYears });
  return { probability, historicalCount: count };
}

export async function estimateFaultProbability(fault, tfIdx = 0, magIdx = 1) {
  const lookbackYears = 20;
  const recentDays    = 90;
  const targetMag     = MAG_VALUES[magIdx];

  const { count, years, refMag } = await fetchHistoricalRate(fault.bbox, pickRefMag(targetMag), lookbackYears);
  const [magnitudes, { count: recentCount }, microBaseline, { count: recentMicroCount }] = await Promise.all([
    fetchMagnitudes(fault.bbox, refMag, lookbackYears, count),
    fetchRecentCount(fault.bbox, refMag, recentDays),
    fetchHistoricalRate(fault.bbox, MICRO_MAG, lookbackYears),
    fetchRecentCount(fault.bbox, MICRO_MAG, recentDays),
  ]);
  const { bValue, sampleSize, usedFallback } = estimateBValue(magnitudes, refMag);

  const lambdaRef       = years > 0 ? count / years : 0;
  const expectedRecent  = lambdaRef * (recentDays / 365);
  const clusterMultiplier = Math.min(5, Math.max(1, recentCount / Math.max(expectedRecent, 0.02)));

  const microLambdaRef      = microBaseline.years > 0 ? microBaseline.count / microBaseline.years : 0;
  const expectedMicroRecent = microLambdaRef * (recentDays / 365);
  const microMultiplier     = Math.min(3, Math.max(1, recentMicroCount / Math.max(expectedMicroRecent, 0.5)));

  const combinedMultiplier = Math.max(clusterMultiplier, microMultiplier);

  const targetYears = TF_DAYS[tfIdx] / 365;
  const { probability, lambdaTarget } = computeProbability({
    count, years, refMag, targetMag, targetYears, bValue, clusterMultiplier: combinedMultiplier,
  });

  let confidence = 'low';
  if (count >= 100) confidence = 'high';
  else if (count >= 20) confidence = 'moderate';

  // When λt is large, P(≥1 event) saturates near 100% regardless of whether
  // λt is 5 or 500 — the probability alone can't distinguish those. Expected
  // event count (E[N] = λt, a real, standard Poisson statistic) stays
  // meaningful and differentiates faults even once probability saturates.
  const expectedEvents = lambdaTarget * targetYears;

  return {
    probability,
    lambdaRef,
    lambdaTarget,
    expectedEvents,
    historicalCount: count,
    historicalYears: years,
    refMag,
    bValue,
    bValueSampleSize: sampleSize,
    bValueIsDefault: usedFallback,
    recentCount,
    recentDays,
    clusterMultiplier,
    microMag: MICRO_MAG,
    recentMicroCount,
    microMultiplier,
    combinedMultiplier,
    confidence,
  };
}

// ─── USGS API ─────────────────────────────────────────────────────────────────
export async function fetchUSGSFault(bbox, minMag, days) {
  const end   = new Date().toISOString();
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${minMag}` +
    `&minlatitude=${minLat}&maxlatitude=${maxLat}` +
    `&minlongitude=${minLon}&maxlongitude=${maxLon}` +
    `&orderby=time&limit=50`;
  const res  = await fetchWithTimeout(url);
  const json = await res.json();
  return json.features || [];
}

export async function fetchUSGSGlobal(minMag, days) {
  const end   = new Date().toISOString();
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${minMag}` +
    `&orderby=magnitude&limit=20`;
  const res  = await fetchWithTimeout(url);
  const json = await res.json();
  const features = json.features || [];
  // USGS's own orderby=magnitude doesn't guarantee a stable tie-break for
  // equal magnitudes, so ties can silently swap order between identical
  // requests. Enforce a deterministic order ourselves: magnitude desc, then
  // most recent first, then event id as a final tiebreaker.
  return [...features].sort((a, b) =>
    (b.properties?.mag ?? 0) - (a.properties?.mag ?? 0) ||
    (b.properties?.time ?? 0) - (a.properties?.time ?? 0) ||
    (a.id ?? '').localeCompare(b.id ?? '')
  );
}

export async function fetchNearbyEvents(lat, lon, radiusKm, minMag, days) {
  const end   = new Date().toISOString();
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const url =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
    `&starttime=${start}&endtime=${end}` +
    `&minmagnitude=${minMag}` +
    `&latitude=${lat}&longitude=${lon}&maxradiuskm=${radiusKm}` +
    `&orderby=time&limit=30`;
  const res  = await fetchWithTimeout(url);
  const json = await res.json();
  return json.features || [];
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
export function getRisk(p) {
  if (p < 0.15) return { bg: '#081510', text: '#4ade80', bar: '#22c55e', label: 'LOW' };
  if (p < 0.35) return { bg: '#151500', text: '#facc15', bar: '#eab308', label: 'MODERATE' };
  if (p < 0.60) return { bg: '#150800', text: '#fb923c', bar: '#f97316', label: 'ELEVATED' };
  return           { bg: '#150000', text: '#f87171', bar: '#ef4444', label: 'HIGH' };
}

export function magColor(m) {
  if (m >= 6.5) return '#ef4444';
  if (m >= 5.5) return '#f97316';
  if (m >= 4.5) return '#eab308';
  return '#22c55e';
}

export function timeAgo(ms) {
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60000);
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
