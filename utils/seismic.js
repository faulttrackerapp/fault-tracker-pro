import { FACTORS } from '../constants/faults';

// ─── SEEDED RNG ───────────────────────────────────────────────────────────────
function seedRng(seed) {
  let s = Math.abs(seed) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ─── PROBABILITY MODEL ────────────────────────────────────────────────────────
export function modelProb(faultId, recentCount = 0, tfIdx = 0, magIdx = 1) {
  const seed = faultId.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 17);
  const rng = seedRng(seed + tfIdx * 1000 + magIdx * 100);
  const timeBoost   = [0.04, 0.10, 0.20, 0.42][tfIdx];
  const magPenalty  = [0.00, -0.07, -0.17, -0.30][magIdx];
  const activityBoost = Math.min(0.20, recentCount * 0.025);
  const base = FACTORS.reduce((sum, f) => {
    const v = Math.min(1, Math.max(0, rng() * 0.55 + timeBoost + magPenalty + 0.08));
    return sum + v * f.weight;
  }, 0);
  return Math.min(0.97, Math.max(0.02, base + activityBoost));
}

export function modelFactorScores(faultId, tfIdx = 0, magIdx = 1) {
  const seed = faultId.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 17);
  const rng = seedRng(seed + tfIdx * 1000 + magIdx * 100);
  const timeBoost  = [0.04, 0.10, 0.20, 0.42][tfIdx];
  const magPenalty = [0.00, -0.07, -0.17, -0.30][magIdx];
  const out = {};
  FACTORS.forEach(f => {
    out[f.id] = Math.min(1, Math.max(0, rng() * 0.55 + timeBoost + magPenalty + 0.08));
  });
  return out;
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
