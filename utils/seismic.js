import { TF_DAYS, MAG_VALUES } from '../constants/faults';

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
    const res  = await fetch(url);
    const text = await res.text();
    result.count = parseInt(text, 10) || 0;
  } catch (e) {
    console.log('fetchHistoricalRate error:', e);
  }
  rateCache.set(key, result);
  return result;
}

// ─── GUTENBERG-RICHTER + POISSON PROBABILITY MODEL ────────────────────────────
// Standard seismological method (used throughout probabilistic seismic hazard
// analysis): estimate the annual rate of qualifying events at a reference
// magnitude from real historical USGS data, scale it to the target magnitude
// with the Gutenberg-Richter frequency-magnitude relationship
// (log10 N = a - bM; b=1.0 is the widely-used global average absent a local
// regression), then apply the homogeneous Poisson process formula
// P = 1 - e^(-λt) for the probability of at least one qualifying event in the
// selected time window. This is a statistical estimate from real data, not a
// prediction — no scientific method can reliably forecast the timing of a
// specific earthquake.
export function computeProbability({ count, years, refMag, targetMag, targetYears, bValue = 1.0 }) {
  const lambdaRef    = years > 0 ? count / years : 0;
  const lambdaTarget = lambdaRef * Math.pow(10, -bValue * (targetMag - refMag));
  const probability  = 1 - Math.exp(-lambdaTarget * targetYears);
  return { probability, lambdaRef, lambdaTarget };
}

export async function estimateFaultProbability(fault, tfIdx = 0, magIdx = 1) {
  const { count, years, refMag } = await fetchHistoricalRate(fault.bbox);
  const targetYears = TF_DAYS[tfIdx] / 365;
  const targetMag   = MAG_VALUES[magIdx];
  const { probability, lambdaRef, lambdaTarget } = computeProbability({
    count, years, refMag, targetMag, targetYears,
  });
  return {
    probability,
    lambdaRef,
    lambdaTarget,
    historicalCount: count,
    historicalYears: years,
    refMag,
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
  const res  = await fetch(url);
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
  const res  = await fetch(url);
  const json = await res.json();
  return json.features || [];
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
  const res  = await fetch(url);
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
