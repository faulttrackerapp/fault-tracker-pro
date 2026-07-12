import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, Image, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, RefreshControl, StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FAULTS, MAG_OPTIONS, MAG_VALUES, TIMEFRAMES, TF_DAYS, TYPE_COLORS } from '../constants/faults';
import { estimateFaultProbabilityQuick, fetchUSGSGlobal, getRisk, magColor, timeAgo } from '../utils/seismic';

export default function HomeScreen({ navigation, isPro }) {
  const [tfIdx,       setTfIdx]      = useState(0);
  const [magIdx,      setMagIdx]     = useState(3);
  const [globalTop,   setGlobalTop]  = useState([]);
  const [faultProbs,  setFaultProbs] = useState({});
  const [loading,     setLoading]    = useState(true);
  const [refreshing,  setRefreshing] = useState(false);
  const [error,       setError]      = useState(null);

  // Guards against a stale, slow-to-resolve request (e.g. an older tfIdx/magIdx
  // selection, or an overlapping pull-to-refresh) overwriting fresher state —
  // only the most recently started call is allowed to commit its results.
  const requestIdRef = useRef(0);

  const load = useCallback(async (isRefresh = false) => {
    const myId = ++requestIdRef.current;
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const events = await fetchUSGSGlobal(MAG_VALUES[magIdx], TF_DAYS[tfIdx]);
      const probs = {};
      await Promise.all(FAULTS.map(async f => {
        probs[f.id] = (await estimateFaultProbabilityQuick(f, tfIdx, magIdx)).probability;
      }));
      if (requestIdRef.current === myId) {
        setGlobalTop(events.slice(0, 5));
        setFaultProbs(probs);
      }
    } catch (e) {
      if (requestIdRef.current === myId) setError('Could not reach USGS.');
      const probs = {};
      await Promise.all(FAULTS.map(async f => {
        probs[f.id] = (await estimateFaultProbabilityQuick(f, tfIdx, magIdx)).probability;
      }));
      if (requestIdRef.current === myId) setFaultProbs(probs);
    }
    if (requestIdRef.current === myId) { setLoading(false); setRefreshing(false); }
  }, [tfIdx, magIdx]);

  useEffect(() => { load(); }, [load]);

  const sortedFaults = [...FAULTS].sort((a, b) =>
    (faultProbs[b.id] || 0) - (faultProbs[a.id] || 0) || a.id.localeCompare(b.id)
  );
  const top5 = sortedFaults.slice(0, 5);

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0d1117', '#07090f']} style={s.header}>
        <View style={s.headerRow}>
          <Image source={require('../assets/logo.png')} style={s.headerLogo} />
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>FAULT TRACKER PRO</Text>
            <Text style={s.headerSub}>LIVE USGS · 20 FAULTS · REAL SEISMICITY MODEL</Text>
          </View>
        </View>
        {isPro && <View style={s.proBadge}><Text style={s.proBadgeText}>PRO</Text></View>}
      </LinearGradient>

      <ScrollView
        style={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#58a6ff" />}
      >
        <TouchableOpacity style={s.conditionsBtn} onPress={() => navigation.navigate('GlobalConditions')}>
          <Text style={s.conditionsBtnText}>🌍 TODAY'S GLOBAL CONDITIONS →</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.conditionsBtn, { marginTop: 8 }]} onPress={() => navigation.navigate('Watchlist')}>
          <Text style={s.conditionsBtnText}>⭐ MY WATCHLIST →</Text>
        </TouchableOpacity>

        {/* Controls */}
        <View style={s.controlGroup}>
          <View style={s.labelRow}>
            <View style={s.labelAccent} />
            <Text style={s.controlLabel}>TIMEFRAME</Text>
          </View>
          <View style={s.pillRow}>
            {TIMEFRAMES.slice(0, -1).map((t, i) => (
              <TouchableOpacity key={t} style={[s.pill, tfIdx === i && s.pillActive]} onPress={() => setTfIdx(i)}>
                <Text style={[s.pillText, tfIdx === i && s.pillTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={s.controlGroup}>
          <View style={s.labelRow}>
            <View style={s.labelAccent} />
            <Text style={s.controlLabel}>MIN MAGNITUDE</Text>
          </View>
          <View style={s.pillRow}>
            {MAG_OPTIONS.map((m, i) => (
              <TouchableOpacity key={m} style={[s.pill, magIdx === i && s.pillActive]} onPress={() => setMagIdx(i)}>
                <Text style={[s.pillText, magIdx === i && s.pillTextActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {error && <View style={s.errorBanner}><Text style={s.errorText}>⚠️ {error}</Text></View>}

        {/* Top 5 Live Events */}
        <View style={[s.labelRow, s.sectionLabelRow]}>
          <View style={[s.labelAccent, { backgroundColor: '#ef4444' }]} />
          <Text style={s.sectionTitle}>⚡ TOP 5 GLOBAL EVENTS · LIVE USGS</Text>
        </View>
        {loading ? (
          <ActivityIndicator color="#58a6ff" style={{ marginVertical: 20 }} />
        ) : globalTop.length === 0 ? (
          <View style={s.emptyCard}><Text style={s.emptyText}>No events for this filter. Try a lower magnitude.</Text></View>
        ) : globalTop.map((ev, i) => {
          const p  = ev.properties;
          const m  = p.mag;
          const mc = magColor(m);
          const medals = ['🥇','🥈','🥉','4️⃣','5️⃣'];
          return (
            <View key={ev.id} style={[s.eventCard, { borderLeftColor: mc }]}>
              <View style={s.eventRow}>
                <Text style={s.medal}>{medals[i]}</Text>
                <Text style={[s.eventMag, { color: mc }]}>M{m?.toFixed(1)}</Text>
                <Text style={s.eventPlace} numberOfLines={1}>{p.place}</Text>
              </View>
              <Text style={s.eventMeta}>
                Depth: {ev.geometry?.coordinates?.[2]?.toFixed(0) ?? '?'} km · {timeAgo(p.time)}
              </Text>
              <View style={s.miniBarBg}>
                <View style={[s.miniBarFill, { width: `${Math.min(100,((m-4)/5)*100)}%`, backgroundColor: mc }]} />
              </View>
            </View>
          );
        })}

        {/* Top 5 Highest Risk Faults */}
        <View style={[s.labelRow, s.sectionLabelRow, { marginTop: 20 }]}>
          <View style={[s.labelAccent, { backgroundColor: '#f59e0b' }]} />
          <Text style={s.sectionTitle}>🏆 TOP 5 HIGHEST RISK FAULTS</Text>
        </View>
        {top5.map((f, i) => {
          const p = faultProbs[f.id] || 0;
          const r = getRisk(p);
          const medals = ['🥇','🥈','🥉','4️⃣','5️⃣'];
          return (
            <TouchableOpacity
              key={f.id}
              style={[s.faultCard, i === 0 && { borderColor: r.bar + '66' }]}
              onPress={() => navigation.navigate('FaultDetail', { faultId: f.id, tfIdx, magIdx })}
            >
              <View style={s.faultRow}>
                <Text style={s.medal}>{medals[i]}</Text>
                <View style={s.faultInfo}>
                  <Text style={s.faultName}>{f.flag} {f.label}</Text>
                  <Text style={s.faultRegion}>{f.region} · <Text style={{ color: TYPE_COLORS[f.type] }}>{f.type}</Text></Text>
                  <View style={s.miniBarBg}>
                    <View style={[s.miniBarFill, { width: `${p * 100}%`, backgroundColor: r.bar }]} />
                  </View>
                </View>
                <View style={s.faultProbBox}>
                  <Text style={[s.faultProb, { color: r.text }]}>{(p * 100).toFixed(0)}%</Text>
                  <Text style={[s.faultRisk, { color: r.text }]}>{r.label}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* View All Button */}
        <TouchableOpacity style={s.viewAllBtn} onPress={() => navigation.navigate('Rankings', { tfIdx, magIdx })}>
          <Text style={s.viewAllText}>VIEW ALL 20 FAULTS →</Text>
        </TouchableOpacity>

        <View style={s.footer}>
          <Text style={s.footerText}>
            📡 Live data: USGS Earthquake Hazards Program{'\n'}
            ⚠️ Educational use only — not for emergency planning
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#07090f' },
  header:          { paddingTop: 56, paddingBottom: 14, paddingHorizontal: 18, position: 'relative' },
  headerRow:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerLogo:      { width: 46, height: 46, borderRadius: 23 },
  headerTitle:     { fontSize: 17, fontWeight: '800', color: '#f0f6fc', letterSpacing: 1.5, fontFamily: 'monospace' },
  headerSub:       { fontSize: 10, color: '#6e7681', letterSpacing: 1, marginTop: 2, fontFamily: 'monospace' },
  proBadge:        { position: 'absolute', top: 58, right: 18, backgroundColor: '#7c3aed', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  proBadgeText:    { color: '#e9d5ff', fontSize: 10, fontWeight: '700', fontFamily: 'monospace' },
  scroll:          { flex: 1 },
  controlGroup:    { paddingHorizontal: 16, marginTop: 14 },
  labelRow:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  sectionLabelRow: { marginHorizontal: 16, marginTop: 18, marginBottom: 8 },
  labelAccent:     { width: 4, height: 14, borderRadius: 2, backgroundColor: '#58a6ff' },
  controlLabel:    { fontSize: 12, color: '#f0f6fc', fontWeight: '800', letterSpacing: 1.4, fontFamily: 'monospace' },
  pillRow:         { flexDirection: 'row', gap: 6 },
  pill:            { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  pillActive:      { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  pillText:        { fontSize: 11, color: '#6e7681', fontFamily: 'monospace' },
  pillTextActive:  { color: '#58a6ff' },
  errorBanner:     { margin: 16, padding: 10, backgroundColor: '#1a1000', borderRadius: 6, borderWidth: 1, borderColor: '#f97316' },
  errorText:       { fontSize: 11, color: '#fb923c', fontFamily: 'monospace' },
  sectionTitle:    { fontSize: 12, color: '#f0f6fc', fontWeight: '800', letterSpacing: 1.4, fontFamily: 'monospace' },
  eventCard:       { marginHorizontal: 16, marginBottom: 7, backgroundColor: '#0f1318', borderRadius: 8, padding: 12, borderLeftWidth: 3, borderColor: '#21262d' },
  eventRow:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  medal:           { fontSize: 16 },
  eventMag:        { fontSize: 16, fontWeight: '700', fontFamily: 'monospace' },
  eventPlace:      { flex: 1, fontSize: 11, color: '#c9d1d9', fontFamily: 'monospace' },
  eventMeta:       { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginBottom: 6 },
  faultCard:       { marginHorizontal: 16, marginBottom: 7, backgroundColor: '#0f1318', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#1e2530' },
  faultRow:        { flexDirection: 'row', alignItems: 'center', gap: 10 },
  faultInfo:       { flex: 1 },
  faultName:       { fontSize: 13, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace', marginBottom: 2 },
  faultRegion:     { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginBottom: 6 },
  faultProbBox:    { alignItems: 'flex-end' },
  faultProb:       { fontSize: 22, fontWeight: '700', fontFamily: 'monospace' },
  faultRisk:       { fontSize: 9, fontFamily: 'monospace', opacity: 0.8 },
  miniBarBg:       { height: 3, backgroundColor: '#07090f', borderRadius: 2, overflow: 'hidden' },
  miniBarFill:     { height: '100%', borderRadius: 2 },
  viewAllBtn:      { margin: 16, padding: 12, backgroundColor: '#161b22', borderRadius: 7, borderWidth: 1, borderColor: '#30363d', alignItems: 'center' },
  conditionsBtn:   { margin: 16, marginBottom: 0, padding: 12, backgroundColor: '#0f1318', borderRadius: 8, borderWidth: 1, borderColor: '#21262d', alignItems: 'center' },
  conditionsBtnText: { color: '#58a6ff', fontSize: 12, fontWeight: '700', letterSpacing: 0.5, fontFamily: 'monospace' },
  viewAllText:     { color: '#58a6ff', fontSize: 12, fontWeight: '700', letterSpacing: 1, fontFamily: 'monospace' },
  emptyCard:       { marginHorizontal: 16, padding: 16, backgroundColor: '#0f1318', borderRadius: 8, alignItems: 'center' },
  emptyText:       { color: '#6e7681', fontSize: 12, fontFamily: 'monospace', textAlign: 'center' },
  footer:          { margin: 16, padding: 12, backgroundColor: '#0f1318', borderRadius: 6 },
  footerText:      { fontSize: 9, color: '#4a5568', fontFamily: 'monospace', lineHeight: 16 },
});
