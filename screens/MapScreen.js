/**
 * screens/MapScreen.js
 * Visual fault map — draws actual fault TRACES as lines (polylines), color-coded by risk,
 * with tappable risk pins along each line. Config-aware: shows CA-only or International
 * faults depending on which app variant is built.
 *
 * SETUP: npx expo install react-native-maps
 */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { getVisibleFaults, TYPE_COLORS } from '../constants/faults';
import { estimateFaultProbabilityQuick, getRisk } from '../utils/seismic';
import { CONFIG } from '../config/appVariant';

export default function MapScreen({ navigation }) {
  const [probs, setProbs] = useState({});
  const [selectedFault, setSelectedFault] = useState(null);
  const mapRef = useRef(null);
  const faults = getVisibleFaults();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = {};
      await Promise.all(faults.map(async f => {
        p[f.id] = (await estimateFaultProbabilityQuick(f, 0, 3)).probability;
      }));
      if (!cancelled) setProbs(p);
    })();
    return () => { cancelled = true; };
  }, []);

  const fitToFaults = () => {
    if (!mapRef.current || faults.length === 0) return;
    const allPoints = faults.flatMap(f => f.trace.map(pt => ({ latitude: pt.lat, longitude: pt.lng })));
    mapRef.current.fitToCoordinates(allPoints, {
      edgePadding: { top: 60, right: 40, bottom: 160, left: 40 },
      animated: true,
    });
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>🗺️ {CONFIG.appName === 'CA Fault Tracker' ? 'CALIFORNIA' : 'GLOBAL'} FAULT MAP</Text>
        <TouchableOpacity style={s.fitBtn} onPress={fitToFaults}>
          <Text style={s.fitBtnText}>⊡ FIT ALL</Text>
        </TouchableOpacity>
      </View>

      <MapView
        ref={mapRef}
        style={s.map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={CONFIG.mapInitialRegion}
        customMapStyle={Platform.OS === 'android' ? DARK_MAP_STYLE : undefined}
        onMapReady={fitToFaults}
      >
        {faults.map(f => {
          const p = probs[f.id] || 0;
          const risk = getRisk(p);
          const coords = f.trace.map(pt => ({ latitude: pt.lat, longitude: pt.lng }));
          const midpoint = f.trace[Math.floor(f.trace.length / 2)];

          return (
            <React.Fragment key={f.id}>
              {/* Glow underlay for visibility */}
              <Polyline
                coordinates={coords}
                strokeColor={risk.bar}
                strokeWidth={8}
                strokeOpacity={0.25}
              />
              {/* Main fault line */}
              <Polyline
                coordinates={coords}
                strokeColor={risk.bar}
                strokeWidth={3}
              />
              {/* Risk marker at midpoint */}
              <Marker
                coordinate={{ latitude: midpoint.lat, longitude: midpoint.lng }}
                onPress={() => setSelectedFault(f.id)}
              >
                <View style={[s.pin, { backgroundColor: risk.bar }]}>
                  <Text style={s.pinText}>{Math.round(p * 100)}</Text>
                </View>
              </Marker>
            </React.Fragment>
          );
        })}
      </MapView>

      {/* Selected fault detail card */}
      {selectedFault && (() => {
        const f = faults.find(x => x.id === selectedFault);
        const p = probs[selectedFault] || 0;
        const risk = getRisk(p);
        return (
          <TouchableOpacity
            style={[s.detailCard, { borderColor: risk.bar + '66' }]}
            onPress={() => navigation.navigate('FaultDetail', { faultId: f.id, tfIdx: 0, magIdx: 3 })}
          >
            <View style={s.detailRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.detailName}>{f.flag} {f.label}</Text>
                <Text style={s.detailRegion}>{f.region} · <Text style={{ color: TYPE_COLORS[f.type] }}>{f.type}</Text></Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[s.detailPct, { color: risk.text }]}>{(p * 100).toFixed(0)}%</Text>
                <Text style={[s.detailRisk, { color: risk.text }]}>{risk.label}</Text>
              </View>
            </View>
            <View style={s.detailBarBg}>
              <View style={[s.detailBarFill, { width: `${p * 100}%`, backgroundColor: risk.bar }]} />
            </View>
            <Text style={s.detailCta}>Tap for full probability breakdown →</Text>
          </TouchableOpacity>
        );
      })()}

      {/* Legend */}
      <View style={s.legend}>
        <LegendDot color="#22c55e" label="Low" />
        <LegendDot color="#eab308" label="Moderate" />
        <LegendDot color="#f97316" label="Elevated" />
        <LegendDot color="#ef4444" label="High" />
      </View>
    </View>
  );
}

function LegendDot({ color, label }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={s.legendLabel}>{label}</Text>
    </View>
  );
}

const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0a0e14" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0a0e14" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6e7681" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#1e2530" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#161b22" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#050708" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#0d1117" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
];

const s = StyleSheet.create({
  container:     { flex: 1, backgroundColor: '#07090f' },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                   padding: 12, backgroundColor: '#0d1117', borderBottomWidth: 1, borderBottomColor: '#21262d' },
  headerTitle:   { fontSize: 12, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace', letterSpacing: 1 },
  fitBtn:        { borderWidth: 1, borderColor: '#30363d', borderRadius: 5, paddingHorizontal: 10, paddingVertical: 5 },
  fitBtnText:    { fontSize: 9, color: '#58a6ff', fontFamily: 'monospace' },
  map:           { flex: 1 },
  pin:           { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  pinText:       { color: '#fff', fontSize: 10, fontWeight: '800', fontFamily: 'monospace' },
  detailCard:    { position: 'absolute', bottom: 64, left: 12, right: 12, backgroundColor: '#0f1318', borderRadius: 10, padding: 14, borderWidth: 1 },
  detailRow:     { flexDirection: 'row', alignItems: 'center' },
  detailName:    { fontSize: 13, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  detailRegion:  { fontSize: 10, color: '#6e7681', marginTop: 2, fontFamily: 'monospace' },
  detailPct:     { fontSize: 20, fontWeight: '800', fontFamily: 'monospace' },
  detailRisk:    { fontSize: 9, fontFamily: 'monospace' },
  detailBarBg:   { height: 3, backgroundColor: '#07090f', borderRadius: 2, marginTop: 8, overflow: 'hidden' },
  detailBarFill: { height: '100%', borderRadius: 2 },
  detailCta:     { fontSize: 10, color: '#58a6ff', marginTop: 8, fontFamily: 'monospace' },
  legend:        { position: 'absolute', bottom: 10, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-around',
                   backgroundColor: '#0d1117ee', borderRadius: 8, padding: 8, borderWidth: 1, borderColor: '#21262d' },
  legendItem:    { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot:     { width: 8, height: 8, borderRadius: 4 },
  legendLabel:   { fontSize: 9, color: '#8b949e', fontFamily: 'monospace' },
});

/**
 * ── ANDROID SETUP NOTE ──
 * Add to app.json under "android":
 * "config": { "googleMaps": { "apiKey": "YOUR_GOOGLE_MAPS_API_KEY" } }
 * Get free key at: https://console.cloud.google.com/google/maps-apis
 *
 * ── FOR REAL FAULT GEOMETRY ──
 * The `trace` arrays above are simplified approximations for visual purposes.
 * For scientifically accurate fault lines, pull GeoJSON from:
 * https://earthquake.usgs.gov/hazards/qfaults/ (USGS Quaternary Fault Database)
 * and replace the `trace` field per fault with the real coordinate array.
 */
