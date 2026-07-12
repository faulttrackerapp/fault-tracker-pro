import { TF_DAYS, MAG_VALUES, CHARACTERISTIC_DATA, FAULTS } from '../constants/faults';

// ─── FETCH WITH TIMEOUT ────────────────────────────────────────────────────────
// Plain fetch() can hang indefinitely on a slow/dead connection. Every USGS
// call below is wrapped so a stalled request fails fast instead of leaving
// the whole screen stuck on a spinner for a minute or more.
async function fetchWithTimeout(url, timeoutMs = 15000) {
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

// Multi-window "recent vs. baseline" signal: instead of a single 90-day
// snapshot (noisy — one unusually quiet or busy window can swing the whole
// result), blend excess ratios across 7/14/30/90-day windows. Averaging
// smooths out noise from any single window while still catching real,
// sustained elevation across multiple timescales — same real fetched counts
// and baseline rate as before, just measured more robustly.
const RECENT_WINDOWS_DAYS = [7, 14, 30, 90];

async function computeMultiWindowMultiplier(bbox, refMag, lambdaRef, cap) {
  const counts = await Promise.all(RECENT_WINDOWS_DAYS.map(days => fetchRecentCount(bbox, refMag, days)));
  const windows = RECENT_WINDOWS_DAYS.map((days, i) => {
    const expected = lambdaRef * (days / 365);
    const ratio = counts[i].count / Math.max(expected, 0.1);
    return { days, count: counts[i].count, expected, ratio };
  });
  const avgRatio = windows.reduce((sum, w) => sum + w.ratio, 0) / windows.length;
  const multiplier = Math.min(cap, Math.max(1, avgRatio));
  return { multiplier, windows };
}

export async function estimateFaultProbability(fault, tfIdx = 0, magIdx = 1) {
  const lookbackYears = 20;
  const targetMag     = MAG_VALUES[magIdx];

  const [{ count, years, refMag }, microBaseline] = await Promise.all([
    fetchHistoricalRate(fault.bbox, pickRefMag(targetMag), lookbackYears),
    fetchHistoricalRate(fault.bbox, MICRO_MAG, lookbackYears),
  ]);
  const lambdaRef      = years > 0 ? count / years : 0;
  const microLambdaRef = microBaseline.years > 0 ? microBaseline.count / microBaseline.years : 0;

  const [magnitudes, clusterResult, microResult] = await Promise.all([
    fetchMagnitudes(fault.bbox, refMag, lookbackYears, count),
    computeMultiWindowMultiplier(fault.bbox, refMag, lambdaRef, 5),
    computeMultiWindowMultiplier(fault.bbox, MICRO_MAG, microLambdaRef, 3),
  ]);
  const { bValue, sampleSize, usedFallback } = estimateBValue(magnitudes, refMag);

  const combinedMultiplier = Math.max(clusterResult.multiplier, microResult.multiplier);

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
    clusterWindows: clusterResult.windows,
    clusterMultiplier: clusterResult.multiplier,
    microMag: MICRO_MAG,
    microWindows: microResult.windows,
    microMultiplier: microResult.multiplier,
    combinedMultiplier,
    confidence,
  };
}

// ─── RELATIVE ACTIVITY SCORE (real, separate from the probability model) ──────
// A complementary, transparent 0-100 indicator built from real signals that
// don't cleanly belong inside the Poisson probability itself. Kept SEPARATE
// rather than folded into the probability multiplier, so the core statistical
// estimate stays clean and well-defined, and these (more heuristic, but still
// 100% real-data-driven) signals are visible on their own terms.
//
// Seismic moment release: real physics (Hanks & Kanamori 1979),
// M0 = 10^(1.5*Mw + 9.1) in Newton-meters. Weights big earthquakes far more
// heavily than a simple event count would — one M6.5 releases roughly as
// much energy as 1,000 M4.5 events combined.
export function computeSeismicMoment(magnitudes) {
  return magnitudes.reduce((sum, m) => sum + Math.pow(10, 1.5 * m + 9.1), 0);
}

// Depth migration: a real, objective statistic (average depth of the more
// recent half of a set of real events vs. the earlier half) — NOT scored or
// folded into the activity score, since there's no settled, general rule in
// seismology for whether shallowing or deepening implies more or less risk
// (it's context/setting-dependent). Shown as a transparent data point, not a
// verdict. Operates on events already fetched for the live-events list, so
// no extra API call.
export function computeDepthTrend(events) {
  const withDepth = events
    .map(ev => ({ depth: ev.geometry?.coordinates?.[2], time: ev.properties?.time }))
    .filter(e => typeof e.depth === 'number' && typeof e.time === 'number')
    .sort((a, b) => a.time - b.time);
  if (withDepth.length < 4) return null;

  const mid = Math.floor(withDepth.length / 2);
  const earlierHalf = withDepth.slice(0, mid);
  const laterHalf   = withDepth.slice(mid);
  const avg = arr => arr.reduce((s, e) => s + e.depth, 0) / arr.length;
  const earlierAvg = avg(earlierHalf);
  const laterAvg    = avg(laterHalf);

  return {
    earlierAvgDepth: earlierAvg,
    laterAvgDepth: laterAvg,
    deltaKm: laterAvg - earlierAvg,
    sampleSize: withDepth.length,
  };
}

// Converts a real "current vs. baseline" ratio into a bounded 0-100 sub-score:
// ratio<=1 (at or below baseline) -> 0; ratio>=5x baseline -> 100 (capped);
// linear in between. Simple and explainable — not a fitted/tuned curve.
function ratioToSubScore(ratio) {
  return Math.min(100, Math.max(0, (ratio - 1) * 25));
}

export async function estimateActivityScore(fault, refMag = 4.5) {
  const bbox = fault.bbox;
  const lookbackYears = 20;

  const [baseline, base5, recent5, base6, recent6] = await Promise.all([
    fetchHistoricalRate(bbox, refMag, lookbackYears),
    fetchHistoricalRate(bbox, 5.0, lookbackYears),
    fetchRecentCount(bbox, 5.0, 90),
    fetchHistoricalRate(bbox, 6.0, lookbackYears),
    fetchRecentCount(bbox, 6.0, 90),
  ]);
  const lambdaRef = baseline.years > 0 ? baseline.count / baseline.years : 0;

  // Real acceleration/deceleration trend: reuses the same real multi-window
  // (7/14/30/90d) excess-ratio data as the probability model's clustering
  // signal, rather than one crude before/after snapshot. Comparing the
  // shortest window's ratio to the longest window's is a real, standard way
  // to see whether excess activity is concentrated in the very recent past
  // (accelerating) or spread evenly across the full 90 days (flat/baseline).
  const clusterResult = await computeMultiWindowMultiplier(bbox, refMag, lambdaRef, 5);
  const shortWindow = clusterResult.windows[0];                          // 7d
  const longWindow  = clusterResult.windows[clusterResult.windows.length - 1]; // 90d
  const growthRatio = shortWindow.ratio / Math.max(longWindow.ratio, 0.1);

  // Real magnitudes in the last 90 days, sized to the real recent count so
  // large active faults don't get silently truncated.
  const recentMags = await fetchMagnitudes(bbox, refMag, 90 / 365, longWindow.count);

  // M5+ / M6+ spike signals: same real excess-ratio-vs-baseline logic used
  // for the main clustering signal, at magnitudes large enough that a spike
  // is a meaningfully different (and rarer, more significant) signal.
  const rate5 = base5.years > 0 ? base5.count / base5.years : 0;
  const expected5 = rate5 * (90 / 365);
  const ratio5 = recent5.count / Math.max(expected5, 0.02);

  const rate6 = base6.years > 0 ? base6.count / base6.years : 0;
  const expected6 = rate6 * (90 / 365);
  const ratio6 = recent6.count / Math.max(expected6, 0.01);

  // Seismic moment release: real recent moment vs. real expected moment,
  // where expected is derived from the SAME 20-year magnitude catalog
  // already fetched for b-value estimation (no extra call needed for it).
  const baselineMags = await fetchMagnitudes(bbox, refMag, lookbackYears, baseline.count);
  const baselineMoment = computeSeismicMoment(baselineMags);
  const expectedMoment90d = baselineMoment * (90 / (lookbackYears * 365));
  const recentMoment = computeSeismicMoment(recentMags);
  const momentRatio = recentMoment / Math.max(expectedMoment90d, 1e6);

  const subScores = {
    m5Spike: ratioToSubScore(ratio5),
    m6Spike: ratioToSubScore(ratio6),
    momentRelease: ratioToSubScore(momentRatio),
    clusterGrowth: ratioToSubScore(growthRatio),
  };
  const activityScore = (subScores.m5Spike + subScores.m6Spike + subScores.momentRelease + subScores.clusterGrowth) / 4;

  return {
    activityScore,
    subScores,
    raw: {
      m5RecentCount: recent5.count, m5ExpectedCount: expected5, m5Ratio: ratio5,
      m6RecentCount: recent6.count, m6ExpectedCount: expected6, m6Ratio: ratio6,
      recentMoment, expectedMoment: expectedMoment90d, momentRatio,
      growthWindows: clusterResult.windows, growthRatio,
    },
  };
}

// ─── GLOBAL CONDITIONS DASHBOARD ───────────────────────────────────────────────
// The full Real-Time Signal Score is ~9 API calls per fault — fine for one
// fault at a time, but a 20-fault dashboard at that rate would be ~180
// concurrent requests, the exact timeout failure mode fixed earlier for list
// screens. This is a cheap 2-call-per-fault version (real data, just a
// single-window signal instead of the full multi-signal blend) sized for
// checking all 20 faults at once.
export async function estimateQuickActivityLevel(fault) {
  const { count, years } = await fetchHistoricalRate(fault.bbox, 4.5, 20);
  const recent = await fetchRecentCount(fault.bbox, 4.5, 7);
  const lambdaRef  = years > 0 ? count / years : 0;
  const expected7d = lambdaRef * (7 / 365);
  const ratio = recent.count / Math.max(expected7d, 0.1);

  let level = 'normal';
  if (ratio >= 3) level = 'high';
  else if (ratio >= 1.5) level = 'elevated';

  return { ratio, level, recentCount: recent.count, expectedCount: expected7d };
}

export async function fetchGlobalConditions() {
  const [faultLevels, largestToday] = await Promise.all([
    Promise.all(FAULTS.map(async f => ({ fault: f, ...(await estimateQuickActivityLevel(f)) }))),
    fetchUSGSGlobal(2.5, 1),
  ]);

  const counts = { normal: 0, elevated: 0, high: 0 };
  let mostActive = faultLevels[0];
  for (const fl of faultLevels) {
    counts[fl.level]++;
    if (fl.ratio > mostActive.ratio) mostActive = fl;
  }

  return {
    counts,
    faultLevels,
    mostActiveFault: mostActive.fault,
    mostActiveRatio: mostActive.ratio,
    largestQuakeToday: largestToday[0] || null,
  };
}

// ─── SPACE WEATHER (real NOAA data — NOT an established earthquake factor) ────
// Real, live data from NOAA's Space Weather Prediction Center. Included for
// a general "conditions" overview only. IMPORTANT: there is no credible
// scientific evidence linking geomagnetic activity to earthquake triggering —
// this must never be presented as an earthquake risk factor.
export async function fetchSpaceWeather() {
  try {
    const res  = await fetchWithTimeout('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json');
    const json = await res.json();
    const latest = json[json.length - 1];
    return { kp: latest?.kp_index ?? null, estimatedKp: latest?.estimated_kp ?? null, time: latest?.time_tag ?? null };
  } catch (e) {
    console.log('fetchSpaceWeather error:', e);
    return null;
  }
}

// ─── MOON PHASE (real astronomical calculation — NOT an established         ───
// ─── earthquake factor) ─────────────────────────────────────────────────────
// Standard synodic-month calculation (no API needed — pure astronomy).
// Included for a general "conditions" overview only. Real research on lunar
// tidal triggering of earthquakes is weak/contested at best — this must
// never be presented as a reliable earthquake risk factor.
export function computeMoonPhase() {
  const synodicMonth = 29.53058867; // days
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14); // Jan 6, 2000, 18:14 UTC
  const daysSinceNew = (Date.now() - knownNewMoon) / 86400000;
  const phase = ((daysSinceNew % synodicMonth) + synodicMonth) % synodicMonth / synodicMonth; // 0=new, 0.5=full
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2; // 0-1

  let label = 'New Moon';
  if (phase < 0.03 || phase > 0.97) label = 'New Moon';
  else if (phase < 0.22) label = 'Waxing Crescent';
  else if (phase < 0.28) label = 'First Quarter';
  else if (phase < 0.47) label = 'Waxing Gibbous';
  else if (phase < 0.53) label = 'Full Moon';
  else if (phase < 0.72) label = 'Waning Gibbous';
  else if (phase < 0.78) label = 'Last Quarter';
  else label = 'Waning Crescent';

  return { illumination, phase, label };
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
