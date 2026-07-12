import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { FAULTS, MAG_OPTIONS, TIMEFRAMES, TYPE_COLORS } from '../constants/faults';
import { estimateFaultProbabilityQuick, getRisk } from '../utils/seismic';

export default function RankingsScreen({ route, navigation }) {
  const { tfIdx: initTf = 0, magIdx: initMag = 3 } = route.params || {};
  const [tfIdx,  setTfIdx]  = useState(initTf);
  const [magIdx, setMagIdx] = useState(initMag);
  const [probs,  setProbs]  = useState({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = {};
      await Promise.all(FAULTS.map(async f => {
        p[f.id] = (await estimateFaultProbabilityQuick(f, tfIdx, magIdx)).probability;
      }));
      if (!cancelled) setProbs(p);
    })();
    return () => { cancelled = true; };
  }, [tfIdx, magIdx]);

  const sorted = [...FAULTS].sort((a, b) =>
    (probs[b.id] || 0) - (probs[a.id] || 0) || a.id.localeCompare(b.id)
  );
  const medals = ['🥇','🥈','🥉'];

  return (
    <View style={s.container}>
      <ScrollView>
        {/* Filters */}
        <View style={s.controlRow}>
          {TIMEFRAMES.slice(0, -1).map((t, i) => (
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

        <Text style={s.sectionTitle}>
          ALL 20 FAULT SYSTEMS · {MAG_OPTIONS[magIdx]} · {TIMEFRAMES[tfIdx].toUpperCase()}
        </Text>

        {sorted.map((f, i) => {
          const p = probs[f.id] || 0;
          const r = getRisk(p);
          return (
            <TouchableOpacity
              key={f.id}
              style={[s.row, i < 3 && { borderColor: r.bar + '55', backgroundColor: '#0f1318' }]}
              onPress={() => navigation.navigate('FaultDetail', { faultId: f.id, tfIdx, magIdx })}
            >
              <Text style={s.rank}>{i < 3 ? medals[i] : `#${i + 1}`}</Text>
              <Text style={s.flag}>{f.flag}</Text>
              <View style={s.info}>
                <Text style={s.name}>{f.label}</Text>
                <Text style={s.region}>{f.region} · <Text style={{ color: TYPE_COLORS[f.type] }}>{f.type}</Text></Text>
                <View style={s.barBg}>
                  <View style={[s.barFill, { width: `${p * 100}%`, backgroundColor: r.bar }]} />
                </View>
              </View>
              <View style={s.probBox}>
                <Text style={[s.probVal, { color: r.text }]}>{(p * 100).toFixed(0)}%</Text>
                <Text style={[s.riskLbl, { color: r.text }]}>{r.label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={s.footer}>
          <Text style={s.footerText}>Tap any fault for full probability breakdown + live USGS events</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#07090f' },
  controlRow:   { flexDirection: 'row', gap: 5, paddingHorizontal: 14, marginTop: 12 },
  pill:         { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  pillActive:   { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  pillText:     { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  pillTextActive:{ color: '#58a6ff' },
  sectionTitle: { fontSize: 10, color: '#6e7681', letterSpacing: 1, marginHorizontal: 14, marginTop: 16, marginBottom: 8, fontFamily: 'monospace' },
  row:          { flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginBottom: 5,
                  backgroundColor: '#0a0c10', borderRadius: 7, padding: 11, borderWidth: 1, borderColor: '#1e2530', gap: 8 },
  rank:         { fontSize: 14, minWidth: 28, textAlign: 'center' },
  flag:         { fontSize: 14 },
  info:         { flex: 1 },
  name:         { fontSize: 12, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace', marginBottom: 2 },
  region:       { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginBottom: 5 },
  barBg:        { height: 3, backgroundColor: '#07090f', borderRadius: 2, overflow: 'hidden' },
  barFill:      { height: '100%', borderRadius: 2 },
  probBox:      { alignItems: 'flex-end' },
  probVal:      { fontSize: 18, fontWeight: '700', fontFamily: 'monospace' },
  riskLbl:      { fontSize: 9, fontFamily: 'monospace', opacity: 0.8 },
  footer:       { margin: 14, padding: 10, backgroundColor: '#0f1318', borderRadius: 6, alignItems: 'center' },
  footerText:   { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
});
