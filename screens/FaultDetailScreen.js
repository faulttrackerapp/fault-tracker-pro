import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  ActivityIndicator, StyleSheet,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FAULTS, FACTORS, MAG_OPTIONS, TIMEFRAMES, TF_DAYS, MAG_VALUES, TYPE_COLORS } from '../constants/faults';
import { modelProb, modelFactorScores, fetchUSGSFault, getRisk, magColor, timeAgo } from '../utils/seismic';

export default function FaultDetailScreen({ route, isPro }) {
  const { faultId, tfIdx: initTf = 0, magIdx: initMag = 1 } = route.params || {};
  const [tfIdx,         setTfIdx]        = useState(initTf);
  const [magIdx,        setMagIdx]       = useState(initMag);
  const [liveEvents,    setLiveEvents]   = useState([]);
  const [factorScores,  setFactorScores] = useState({});
  const [prob,          setProb]         = useState(0);
  const [loading,       setLoading]      = useState(true);
  const [expanded,      setExpanded]     = useState(null);

  const fault = FAULTS.find(f => f.id === faultId);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const events = await fetchUSGSFault(fault.bbox, Math.min(MAG_VALUES[magIdx], 2.5), TF_DAYS[tfIdx]);
        if (!cancelled) {
          setLiveEvents(events);
          const p = modelProb(faultId, events.length, tfIdx, magIdx);
          setProb(p);
          setFactorScores(modelFactorScores(faultId, tfIdx, magIdx));
        }
      } catch {
        if (!cancelled) {
          setProb(modelProb(faultId, 0, tfIdx, magIdx));
          setFactorScores(modelFactorScores(faultId, tfIdx, magIdx));
        }
      }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [faultId, tfIdx, magIdx]);

  if (!fault) return <View style={s.container}><Text style={{ color: '#fff' }}>Fault not found.</Text></View>;

  const risk = getRisk(prob);
  const sortedFactors = [...FACTORS].sort((a, b) =>
    (factorScores[b.id] || 0) * b.weight - (factorScores[a.id] || 0) * a.weight
  );
  const visibleEvents = isPro ? liveEvents : liveEvents.slice(0, 3);

  return (
    <View style={s.container}>
      <ScrollView>
        {/* Prob Card */}
        <LinearGradient colors={[risk.bg, '#07090f']} style={s.probCard}>
          <Text style={[s.probLabel, { color: risk.text }]}>
            {MAG_OPTIONS[magIdx]} · NEXT {TIMEFRAMES[tfIdx].toUpperCase()}
          </Text>
          {loading
            ? <ActivityIndicator color={risk.text} size="large" style={{ marginVertical: 12 }} />
            : <Text style={[s.probValue, { color: risk.text }]}>{(prob * 100).toFixed(1)}%</Text>
          }
          <View style={[s.riskBadge, { backgroundColor: risk.bar + '30', borderColor: risk.bar + '88' }]}>
            <Text style={[s.riskLabel, { color: risk.text }]}>{risk.label} RISK</Text>
          </View>
          {liveEvents.length > 0 && (
            <Text style={s.liveNote}>📡 Boosted by {liveEvents.length} real USGS events</Text>
          )}

          {/* Prob bar */}
          <View style={s.probBarBg}>
            <View style={[s.probBarFill, { width: `${prob * 100}%`, backgroundColor: risk.bar }]} />
          </View>

          {/* Fault meta */}
          <View style={s.faultMeta}>
            <Text style={s.faultMetaName}>{fault.flag} {fault.label}</Text>
            <Text style={s.faultMetaRegion}>{fault.region}</Text>
            <Text style={[s.faultMetaType, { color: TYPE_COLORS[fault.type] }]}>{fault.type}</Text>
          </View>
        </LinearGradient>

        {/* Filter pills */}
        <View style={s.controlRow}>
          {TIMEFRAMES.map((t, i) => (
            <TouchableOpacity key={t} style={[s.pill, tfIdx === i && s.pillActive]} onPress={() => setTfIdx(i)}>
              <Text style={[s.pillText, tfIdx === i && s.pillTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={s.controlRow}>
          {MAG_OPTIONS.map((m, i) => (
            <TouchableOpacity key={m} style={[s.pill, magIdx === i && s.pillActive]} onPress={() => setMagIdx(i)}>
              <Text style={[s.pillText, magIdx === i && s.pillTextActive]}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Live Events */}
        <Text style={s.sectionTitle}>📡 NEARBY USGS EVENTS ({liveEvents.length})</Text>
        {liveEvents.length === 0 && !loading && (
          <View style={s.emptyCard}><Text style={s.emptyText}>No events in this window. Try a lower magnitude.</Text></View>
        )}
        {visibleEvents.map(ev => {
          const p  = ev.properties;
          const m  = p.mag;
          const mc = magColor(m);
          return (
            <View key={ev.id} style={[s.eventCard, { borderLeftColor: mc }]}>
              <View style={s.eventRow}>
                <Text style={[s.eventMag, { color: mc }]}>M{m?.toFixed(1)}</Text>
                <Text style={s.eventPlace} numberOfLines={1}>{p.place}</Text>
                <Text style={s.eventTime}>{timeAgo(p.time)}</Text>
              </View>
              <Text style={s.eventMeta}>
                Depth: {ev.geometry?.coordinates?.[2]?.toFixed(0) ?? '?'} km ·{' '}
                {ev.geometry?.coordinates?.[1]?.toFixed(2)}°, {ev.geometry?.coordinates?.[0]?.toFixed(2)}°
              </Text>
            </View>
          );
        })}
        {!isPro && liveEvents.length > 3 && (
          <View style={s.proGate}>
            <Text style={s.proGateTitle}>⭐ +{liveEvents.length - 3} more events</Text>
            <Text style={s.proGateSub}>Unlock unlimited history with Pro</Text>
          </View>
        )}

        {/* 18 Factors */}
        <Text style={s.sectionTitle}>📊 18 CONTRIBUTING FACTORS</Text>
        {sortedFactors.map(f => {
          const sc  = factorScores[f.id] || 0;
          const pct = Math.round(sc * 100);
          const bc  = pct > 65 ? '#ef4444' : pct > 40 ? '#f97316' : pct > 20 ? '#eab308' : '#22c55e';
          const open = expanded === f.id;
          return (
            <TouchableOpacity key={f.id} style={s.factorCard} onPress={() => setExpanded(open ? null : f.id)}>
              <View style={s.factorRow}>
                <Text style={s.factorLabel}>{f.label}</Text>
                <View style={s.factorRight}>
                  <Text style={s.factorWt}>wt:{(f.weight * 100).toFixed(0)}%</Text>
                  <Text style={[s.factorPct, { color: bc }]}>{pct}%</Text>
                </View>
              </View>
              <View style={s.miniBarBg}>
                <View style={[s.miniBarFill, { width: `${pct}%`, backgroundColor: bc }]} />
              </View>
              {open && (
                <Text style={s.factorExpanded}>
                  Contribution: <Text style={{ color: '#58a6ff' }}>{(sc * f.weight * 100).toFixed(2)}%</Text> of {(f.weight * 100).toFixed(0)}% max
                </Text>
              )}
            </TouchableOpacity>
          );
        })}

        <View style={s.footer}>
          <Text style={s.footerText}>⚠️ Probabilities are modeled estimates for educational use only.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#07090f' },
  probCard:        { padding: 20, paddingTop: 24 },
  probLabel:       { fontSize: 10, letterSpacing: 1.6, marginBottom: 6, fontFamily: 'monospace' },
  probValue:       { fontSize: 58, fontWeight: '800', lineHeight: 62, fontFamily: 'monospace' },
  riskBadge:       { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 3, marginTop: 8 },
  riskLabel:       { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, fontFamily: 'monospace' },
  liveNote:        { fontSize: 10, color: '#58a6ff', marginTop: 8, fontFamily: 'monospace' },
  probBarBg:       { height: 5, backgroundColor: '#07090f', borderRadius: 3, overflow: 'hidden', marginTop: 14 },
  probBarFill:     { height: '100%', borderRadius: 3 },
  faultMeta:       { marginTop: 14 },
  faultMetaName:   { fontSize: 14, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  faultMetaRegion: { fontSize: 11, color: '#8b949e', marginTop: 2, fontFamily: 'monospace' },
  faultMetaType:   { fontSize: 11, marginTop: 2, fontFamily: 'monospace' },
  controlRow:      { flexDirection: 'row', gap: 5, paddingHorizontal: 14, marginTop: 10 },
  pill:            { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  pillActive:      { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  pillText:        { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  pillTextActive:  { color: '#58a6ff' },
  sectionTitle:    { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, marginHorizontal: 14, marginTop: 18, marginBottom: 8, fontFamily: 'monospace' },
  eventCard:       { marginHorizontal: 14, marginBottom: 5, backgroundColor: '#0f1318', borderRadius: 7, padding: 10, borderLeftWidth: 3 },
  eventRow:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  eventMag:        { fontSize: 14, fontWeight: '700', fontFamily: 'monospace' },
  eventPlace:      { flex: 1, fontSize: 11, color: '#c9d1d9', fontFamily: 'monospace' },
  eventTime:       { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  eventMeta:       { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  emptyCard:       { marginHorizontal: 14, padding: 14, backgroundColor: '#0f1318', borderRadius: 7, alignItems: 'center' },
  emptyText:       { color: '#6e7681', fontSize: 11, fontFamily: 'monospace', textAlign: 'center' },
  proGate:         { marginHorizontal: 14, padding: 14, backgroundColor: '#1a1225', borderRadius: 7, borderWidth: 1, borderColor: '#7c3aed55', alignItems: 'center', marginBottom: 6 },
  proGateTitle:    { color: '#a78bfa', fontSize: 13, fontWeight: '700', fontFamily: 'monospace' },
  proGateSub:      { color: '#6e7681', fontSize: 10, fontFamily: 'monospace', marginTop: 3 },
  factorCard:      { marginHorizontal: 14, marginBottom: 5, backgroundColor: '#0f1318', borderRadius: 6, padding: 10, borderWidth: 1, borderColor: '#1e2530' },
  factorRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  factorLabel:     { fontSize: 11, color: '#c9d1d9', fontFamily: 'monospace', flex: 1 },
  factorRight:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  factorWt:        { fontSize: 9, color: '#6e7681', fontFamily: 'monospace' },
  factorPct:       { fontSize: 12, fontWeight: '700', fontFamily: 'monospace', minWidth: 34, textAlign: 'right' },
  factorExpanded:  { fontSize: 10, color: '#6e7681', marginTop: 6, fontFamily: 'monospace' },
  miniBarBg:       { height: 3, backgroundColor: '#07090f', borderRadius: 2, overflow: 'hidden' },
  miniBarFill:     { height: '100%', borderRadius: 2 },
  footer:          { margin: 14, padding: 10, backgroundColor: '#0f1318', borderRadius: 6 },
  footerText:      { fontSize: 9, color: '#4a5568', fontFamily: 'monospace' },
});
