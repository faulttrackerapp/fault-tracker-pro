import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { fetchGlobalConditions, fetchSpaceWeather, computeMoonPhase, magColor, timeAgo } from '../utils/seismic';

export default function GlobalConditionsScreen({ navigation }) {
  const [conditions, setConditions] = useState(null);
  const [space,       setSpace]      = useState(null);
  const [loading,     setLoading]    = useState(true);
  const moon = computeMoonPhase();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, s] = await Promise.all([fetchGlobalConditions(), fetchSpaceWeather()]);
      if (!cancelled) {
        setConditions(c);
        setSpace(s);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>🌍 TODAY'S GLOBAL CONDITIONS</Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#58a6ff" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView>
          {/* Fault status counts */}
          <Text style={s.sectionTitle}>FAULT STATUS (7-DAY CHECK, M4.5+)</Text>
          <View style={s.statusRow}>
            <View style={[s.statusPill, { borderColor: '#22c55e55' }]}>
              <Text style={s.statusEmoji}>🟢</Text>
              <Text style={s.statusCount}>{conditions.counts.normal}</Text>
              <Text style={s.statusLabel}>normal</Text>
            </View>
            <View style={[s.statusPill, { borderColor: '#eab30855' }]}>
              <Text style={s.statusEmoji}>🟡</Text>
              <Text style={s.statusCount}>{conditions.counts.elevated}</Text>
              <Text style={s.statusLabel}>elevated</Text>
            </View>
            <View style={[s.statusPill, { borderColor: '#ef444455' }]}>
              <Text style={s.statusEmoji}>🔴</Text>
              <Text style={s.statusCount}>{conditions.counts.high}</Text>
              <Text style={s.statusLabel}>high activity</Text>
            </View>
          </View>

          {/* Largest quake today */}
          <Text style={s.sectionTitle}>SEISMIC</Text>
          <View style={s.card}>
            <View style={s.cardRow}>
              <Text style={s.cardIcon}>🌍</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardLabel}>Largest quake today</Text>
                {conditions.largestQuakeToday ? (
                  <Text style={s.cardValue}>
                    <Text style={{ color: magColor(conditions.largestQuakeToday.properties.mag) }}>
                      M{conditions.largestQuakeToday.properties.mag?.toFixed(1)}
                    </Text> {conditions.largestQuakeToday.properties.place} · {timeAgo(conditions.largestQuakeToday.properties.time)}
                  </Text>
                ) : (
                  <Text style={s.cardValue}>No M2.5+ events in the last 24h</Text>
                )}
              </View>
            </View>
            <TouchableOpacity
              style={s.cardRow}
              onPress={() => navigation.navigate('FaultDetail', { faultId: conditions.mostActiveFault.id, tfIdx: 0, magIdx: 3 })}
            >
              <Text style={s.cardIcon}>🔥</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardLabel}>Most active fault (last 7 days)</Text>
                <Text style={s.cardValue}>{conditions.mostActiveFault.flag} {conditions.mostActiveFault.label} · {conditions.mostActiveRatio.toFixed(1)}x baseline →</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Astronomical / space weather — clearly separated, clearly not earthquake factors */}
          <Text style={s.sectionTitle}>SPACE WEATHER & ASTRONOMICAL (SEE NOTE BELOW)</Text>
          <View style={s.card}>
            <View style={s.cardRow}>
              <Text style={s.cardIcon}>⚡</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardLabel}>Geomagnetic activity (Kp index)</Text>
                <Text style={s.cardValue}>{space ? `Kp ${space.kp ?? space.estimatedKp}` : 'Unavailable'}</Text>
              </View>
            </View>
            <View style={s.cardRow}>
              <Text style={s.cardIcon}>🌕</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardLabel}>Moon phase</Text>
                <Text style={s.cardValue}>{moon.label} · {(moon.illumination * 100).toFixed(0)}% illuminated</Text>
              </View>
            </View>
            <Text style={s.disclaimerNote}>
              ⚠️ These two are real, live data — but there is no credible scientific evidence linking
              geomagnetic activity or lunar phase to earthquake risk. Shown for general context only,
              not as earthquake indicators.
            </Text>
          </View>

          <View style={s.footer}>
            <Text style={s.footerText}>
              Fault status uses a lightweight 7-day activity check (real USGS data) across all 20
              tracked faults. Tap "Most active fault" for its full Historical Activity Likelihood and
              Real-Time Signal Score.
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#07090f' },
  header:         { paddingTop: 56, paddingBottom: 14, paddingHorizontal: 18, backgroundColor: '#0d1117', borderBottomWidth: 1, borderBottomColor: '#21262d' },
  headerTitle:    { fontSize: 15, fontWeight: '800', color: '#f0f6fc', letterSpacing: 1, fontFamily: 'monospace' },
  sectionTitle:   { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, marginHorizontal: 16, marginTop: 18, marginBottom: 8, fontFamily: 'monospace' },
  statusRow:      { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  statusPill:     { flex: 1, alignItems: 'center', backgroundColor: '#0f1318', borderRadius: 10, borderWidth: 1, paddingVertical: 14 },
  statusEmoji:    { fontSize: 18, marginBottom: 4 },
  statusCount:    { fontSize: 22, fontWeight: '800', color: '#f0f6fc', fontFamily: 'monospace' },
  statusLabel:    { fontSize: 9, color: '#8b949e', fontFamily: 'monospace', marginTop: 2 },
  card:           { marginHorizontal: 16, backgroundColor: '#0f1318', borderRadius: 10, borderWidth: 1, borderColor: '#1e2530', padding: 12 },
  cardRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  cardIcon:       { fontSize: 20, minWidth: 26, textAlign: 'center' },
  cardLabel:      { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  cardValue:      { fontSize: 12, color: '#f0f6fc', fontFamily: 'monospace', marginTop: 2, fontWeight: '700' },
  disclaimerNote: { fontSize: 9, color: '#f59e0b', fontFamily: 'monospace', lineHeight: 14, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#21262d' },
  footer:         { margin: 16, padding: 12, backgroundColor: '#0f1318', borderRadius: 6 },
  footerText:     { fontSize: 9, color: '#4a5568', fontFamily: 'monospace', lineHeight: 15 },
});
