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

export const FACTORS = [
  { id: "fault_strain",          label: "Fault Strain Accumulation",     weight: 0.12 },
  { id: "ring_of_fire",          label: "Ring of Fire Stress Transfer",  weight: 0.10 },
  { id: "lunar_cycle",           label: "Lunar Tidal Loading",           weight: 0.07 },
  { id: "seismic_gap",           label: "Seismic Gap Duration",          weight: 0.09 },
  { id: "foreshock",             label: "Foreshock Activity",            weight: 0.11 },
  { id: "groundwater",           label: "Groundwater Pressure",          weight: 0.06 },
  { id: "tectonic_rate",         label: "Tectonic Plate Velocity",       weight: 0.08 },
  { id: "ionospheric",           label: "Ionospheric Anomalies",         weight: 0.05 },
  { id: "radon",                 label: "Radon Gas Emissions",           weight: 0.06 },
  { id: "atmospheric",           label: "Atmospheric Pressure Anomaly",  weight: 0.05 },
  { id: "historical_recurrence", label: "Historical Recurrence Interval",weight: 0.08 },
  { id: "volcanic",              label: "Volcanic Activity Coupling",    weight: 0.04 },
  { id: "deep_tremor",           label: "Deep Episodic Tremor",          weight: 0.07 },
  { id: "crustal_deformation",   label: "Crustal Deformation Rate",      weight: 0.06 },
  { id: "thermal_flux",          label: "Geothermal Heat Flux",          weight: 0.04 },
  { id: "ocean_loading",         label: "Ocean Loading Variation",       weight: 0.04 },
  { id: "stress_shadow",         label: "Coulomb Stress Shadow",         weight: 0.05 },
  { id: "mantle_flow",           label: "Mantle Flow Dynamics",          weight: 0.03 },
];

export const TYPE_COLORS = {
  "Strike-Slip": "#58a6ff",
  "Subduction":  "#f97316",
  "Thrust":      "#a78bfa",
  "Normal":      "#34d399",
};

export const MAG_OPTIONS = ["M4.5+", "M5.0+", "M6.0+", "M7.0+"];
export const MAG_VALUES  = [4.5, 5.0, 6.0, 7.0];
export const TIMEFRAMES  = ["24h", "7 days", "30 days", "1 year"];
export const TF_DAYS     = [1, 7, 30, 365];

// Helper: get faults for the active app variant
import { CONFIG } from '../config/appVariant';
export function getVisibleFaults() {
  return FAULTS.filter(f => CONFIG.faultFilterRegions.includes(f.regionTag));
}
