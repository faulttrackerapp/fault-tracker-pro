// ─── FAULT DATABASE (with regionTag for variant filtering + trace points for map lines) ──
// Trace points are simplified multi-point paths approximating real fault geometry
// (for production accuracy, replace with USGS Quaternary Fault Database GeoJSON:
//  https://earthquake.usgs.gov/hazards/qfaults/)

export const FAULTS = [
  {
    id: "san_andreas", label: "San Andreas Fault", region: "California, USA",
    type: "Strike-Slip", regionTag: "California", flag: "🇺🇸",
    bbox: [-122.5,32.5,-114.0,38.5],
    trace: [
      { lat: 40.0, lng: -123.8 }, { lat: 38.8, lng: -123.2 }, { lat: 37.8, lng: -122.4 },
      { lat: 36.7, lng: -121.3 }, { lat: 35.8, lng: -120.4 }, { lat: 34.8, lng: -118.9 },
      { lat: 34.0, lng: -117.3 }, { lat: 33.2, lng: -116.0 },
    ],
  },
  {
    id: "cascadia", label: "Cascadia Subduction Zone", region: "Pacific NW, USA/Canada",
    type: "Subduction", regionTag: "California", flag: "🇺🇸", // northern segment relevant to CA
    bbox: [-126.0,40.0,-120.0,50.0],
    trace: [
      { lat: 50.0, lng: -127.5 }, { lat: 47.0, lng: -125.0 }, { lat: 44.0, lng: -124.3 }, { lat: 40.5, lng: -124.3 },
    ],
  },
  {
    id: "hayward", label: "Hayward Fault", region: "San Francisco Bay Area",
    type: "Strike-Slip", regionTag: "California", flag: "🇺🇸",
    bbox: [-122.5,37.3,-121.6,38.0],
    trace: [
      { lat: 38.0, lng: -122.25 }, { lat: 37.85, lng: -122.2 }, { lat: 37.65, lng: -122.08 }, { lat: 37.4, lng: -121.9 },
    ],
  },
  {
    id: "puente_hills", label: "Puente Hills Fault", region: "Los Angeles, USA",
    type: "Thrust", regionTag: "California", flag: "🇺🇸",
    bbox: [-118.5,33.8,-117.8,34.2],
    trace: [
      { lat: 34.05, lng: -118.15 }, { lat: 34.0, lng: -118.0 }, { lat: 33.95, lng: -117.85 },
    ],
  },
  {
    id: "san_jacinto", label: "San Jacinto Fault", region: "Southern California",
    type: "Strike-Slip", regionTag: "California", flag: "🇺🇸",
    bbox: [-117.5,32.5,-115.5,34.5],
    trace: [
      { lat: 34.3, lng: -117.2 }, { lat: 33.8, lng: -116.9 }, { lat: 33.2, lng: -116.3 }, { lat: 32.7, lng: -115.8 },
    ],
  },
  {
    id: "north_anatolian", label: "North Anatolian Fault", region: "Turkey",
    type: "Strike-Slip", regionTag: "International", flag: "🇹🇷",
    bbox: [26.0,39.5,42.0,42.0],
    trace: [
      { lat: 40.0, lng: 27.0 }, { lat: 40.7, lng: 32.0 }, { lat: 40.9, lng: 36.5 }, { lat: 41.2, lng: 41.0 },
    ],
  },
  {
    id: "east_anatolian", label: "East Anatolian Fault", region: "Turkey",
    type: "Strike-Slip", regionTag: "International", flag: "🇹🇷",
    bbox: [36.0,36.5,42.5,39.5],
    trace: [
      { lat: 37.0, lng: 37.0 }, { lat: 38.0, lng: 39.0 }, { lat: 39.0, lng: 41.0 },
    ],
  },
  {
    id: "nankai_trough", label: "Nankai Trough", region: "Japan",
    type: "Subduction", regionTag: "International", flag: "🇯🇵",
    bbox: [132.0,30.0,140.0,35.0],
    trace: [
      { lat: 31.5, lng: 132.0 }, { lat: 33.0, lng: 135.0 }, { lat: 34.0, lng: 138.0 },
    ],
  },
  {
    id: "tokyo_bay", label: "Tokyo Bay Fault Zone", region: "Tokyo, Japan",
    type: "Thrust", regionTag: "International", flag: "🇯🇵",
    bbox: [138.5,34.5,140.5,36.5],
    trace: [
      { lat: 35.8, lng: 139.5 }, { lat: 35.5, lng: 139.8 }, { lat: 35.2, lng: 140.0 },
    ],
  },
  {
    id: "alpine_fault", label: "Alpine Fault", region: "New Zealand",
    type: "Strike-Slip", regionTag: "International", flag: "🇳🇿",
    bbox: [166.0,-46.5,172.0,-43.0],
    trace: [
      { lat: -44.5, lng: 168.0 }, { lat: -43.5, lng: 170.0 }, { lat: -42.5, lng: 172.0 },
    ],
  },
  {
    id: "hikurangi", label: "Hikurangi Subduction Zone", region: "New Zealand",
    type: "Subduction", regionTag: "International", flag: "🇳🇿",
    bbox: [172.0,-42.0,179.0,-36.0],
    trace: [
      { lat: -41.5, lng: 175.0 }, { lat: -39.0, lng: 177.0 }, { lat: -37.0, lng: 178.5 },
    ],
  },
  {
    id: "dead_sea", label: "Dead Sea Transform Fault", region: "Middle East",
    type: "Strike-Slip", regionTag: "International", flag: "🌍",
    bbox: [34.5,29.0,37.5,37.0],
    trace: [
      { lat: 29.5, lng: 35.0 }, { lat: 32.0, lng: 35.5 }, { lat: 35.5, lng: 36.3 },
    ],
  },
  {
    id: "himalayan_front", label: "Main Himalayan Thrust", region: "India/Nepal/Tibet",
    type: "Thrust", regionTag: "International", flag: "🇮🇳",
    bbox: [72.0,25.0,98.0,32.0],
    trace: [
      { lat: 32.0, lng: 76.0 }, { lat: 28.5, lng: 84.0 }, { lat: 27.0, lng: 91.0 }, { lat: 27.5, lng: 96.0 },
    ],
  },
  {
    id: "sumatran", label: "Sumatran Fault", region: "Indonesia",
    type: "Strike-Slip", regionTag: "International", flag: "🇮🇩",
    bbox: [95.0,-6.0,106.0,6.0],
    trace: [
      { lat: 5.5, lng: 95.3 }, { lat: 0.5, lng: 100.0 }, { lat: -5.0, lng: 104.0 },
    ],
  },
  {
    id: "sunda_trench", label: "Sunda Megathrust", region: "Indonesia/Indian Ocean",
    type: "Subduction", regionTag: "International", flag: "🇮🇩",
    bbox: [90.0,-12.0,122.0,6.0],
    trace: [
      { lat: 5.0, lng: 94.0 }, { lat: -3.0, lng: 100.0 }, { lat: -8.0, lng: 110.0 }, { lat: -10.0, lng: 119.0 },
    ],
  },
  {
    id: "philippine_fault", label: "Philippine Fault System", region: "Philippines",
    type: "Strike-Slip", regionTag: "International", flag: "🇵🇭",
    bbox: [118.0,6.0,127.0,18.5],
    trace: [
      { lat: 17.5, lng: 121.5 }, { lat: 12.0, lng: 124.0 }, { lat: 7.0, lng: 126.0 },
    ],
  },
  {
    id: "wasatch", label: "Wasatch Fault Zone", region: "Utah, USA",
    type: "Normal", regionTag: "USA (Other)", flag: "🇺🇸",
    bbox: [-112.5,37.0,-111.0,42.0],
    trace: [
      { lat: 41.8, lng: -111.9 }, { lat: 40.5, lng: -111.8 }, { lat: 39.0, lng: -111.6 },
    ],
  },
  {
    id: "new_madrid", label: "New Madrid Seismic Zone", region: "Central USA",
    type: "Strike-Slip", regionTag: "USA (Other)", flag: "🇺🇸",
    bbox: [-90.5,35.5,-88.0,37.5],
    trace: [
      { lat: 37.2, lng: -89.6 }, { lat: 36.5, lng: -89.5 }, { lat: 35.8, lng: -90.0 },
    ],
  },
  {
    id: "denali", label: "Denali Fault System", region: "Alaska, USA",
    type: "Strike-Slip", regionTag: "USA (Other)", flag: "🇺🇸",
    bbox: [-153.0,60.0,-141.0,64.0],
    trace: [
      { lat: 63.5, lng: -152.0 }, { lat: 63.0, lng: -147.0 }, { lat: 61.5, lng: -142.0 },
    ],
  },
  {
    id: "peru_chile", label: "Peru-Chile Trench", region: "South America",
    type: "Subduction", regionTag: "International", flag: "🌎",
    bbox: [-76.0,-45.0,-65.0,-5.0],
    trace: [
      { lat: -5.0, lng: -81.0 }, { lat: -18.0, lng: -71.0 }, { lat: -33.0, lng: -72.0 }, { lat: -42.0, lng: -74.0 },
    ],
  },
];

// ─── CHARACTERISTIC EARTHQUAKE DATA (real, published paleoseismic estimates) ──
// Powers the fault-specific renewal-model forecast in utils/seismic.js, which
// answers a different, more specific question than the areal Gutenberg-Richter
// model: "given how long it's been since THIS fault's last big rupture, and
// how regularly it tends to repeat, what's the probability of its next
// characteristic event?" Only included for faults with well-established
// public paleoseismic/historical records — deliberately NOT included for
// faults where a specific last-rupture-year + recurrence-interval pair isn't
// confidently supported by public literature (e.g. Puente Hills, San Jacinto,
// Tokyo Bay, Hikurangi, Dead Sea, Himalayan Front, Sumatran Fault, Philippine
// Fault, Denali, Peru-Chile Trench — these keep the areal model only).
// Values are approximate figures from widely-published seismological
// literature (USGS, UCERF/WGCEP, GNS Science, regional paleoseismic studies)
// — NOT a live authoritative feed, and NOT a substitute for official agency
// hazard assessments, which often integrate multiple fault segments and
// additional data this single-segment model doesn't have.
export const CHARACTERISTIC_DATA = {
  san_andreas: {
    lastRuptureYear: 1857, magnitude: 7.9, recurrenceYears: 150,
    note: 'Southern segment (1857 Fort Tejon rupture) — other segments (e.g. 1906 north) differ.',
  },
  hayward: {
    lastRuptureYear: 1868, magnitude: 6.8, recurrenceYears: 140,
  },
  cascadia: {
    lastRuptureYear: 1700, magnitude: 9.0, recurrenceYears: 500,
    note: 'Full-margin rupture, precisely dated via Japanese tsunami records and coastal subsidence.',
  },
  north_anatolian: {
    lastRuptureYear: 1766, magnitude: 7.4, recurrenceYears: 250,
    note: 'Istanbul/Marmara Sea segment — the well-documented unruptured gap west of the 1999 İzmit rupture.',
  },
  nankai_trough: {
    lastRuptureYear: 1946, magnitude: 8.0, recurrenceYears: 120,
    note: "Japan's official government forecast for this fault (~70-80%/30yr) uses a more detailed multi-segment model than this app's single-segment estimate — treat the official JMA/HERP figure as more authoritative.",
  },
  alpine_fault: {
    lastRuptureYear: 1717, magnitude: 8.0, recurrenceYears: 300,
    note: 'One of the best paleoseismically-dated faults in the world (GNS Science, NZ).',
  },
  wasatch: {
    lastRuptureYear: 700, magnitude: 7.0, recurrenceYears: 1300,
    note: 'Salt Lake City segment only; approximate paleoseismic date. The real Wasatch system has several parallel segments — official Utah assessments combine all of them and will differ from this single-segment estimate.',
  },
  new_madrid: {
    lastRuptureYear: 1812, magnitude: 7.7, recurrenceYears: 500,
    note: '1811-1812 sequence; recurrence estimate per USGS paleoseismology.',
  },
  east_anatolian: {
    lastRuptureYear: 2023, magnitude: 7.8, recurrenceYears: 300,
    note: 'Kahramanmaraş sequence — very recent and well-documented, but the recurrence interval for this fault is less precisely established than North Anatolian.',
  },
  sunda_trench: {
    lastRuptureYear: 2004, magnitude: 9.1, recurrenceYears: 200,
    note: 'Northern segment (2004 Sumatra-Andaman rupture) — the separate Mentawai segment further south is a well-known unruptured gap since ~1797 and behaves very differently.',
  },
};

export const TYPE_COLORS = {
  "Strike-Slip": "#58a6ff",
  "Subduction":  "#f97316",
  "Thrust":      "#a78bfa",
  "Normal":      "#34d399",
};

export const MAG_OPTIONS = ["M2.5+", "M3.5+", "M4.5+", "M5.0+", "M6.0+", "M7.0+"];
export const MAG_VALUES  = [2.5, 3.5, 4.5, 5.0, 6.0, 7.0];
export const TIMEFRAMES  = ["24h", "7 days", "14 days", "30 days", "1 year", "30 years"];
export const TF_DAYS     = [1, 7, 14, 30, 365, 10950];

// Helper: get faults for the active app variant
import { CONFIG } from '../config/appVariant';
export function getVisibleFaults() {
  return FAULTS.filter(f => CONFIG.faultFilterRegions.includes(f.regionTag));
}
