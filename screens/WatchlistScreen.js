import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { FAULTS, TYPE_COLORS } from '../constants/faults';
import { estimateFaultProbabilityQuick, estimateActivityScore, getRisk } from '../utils/seismic';
import { generateActivitySummary } from '../utils/summaries';
import { getWatchlist, removeFromWatchlist, WATCHLIST_FREE_LIMIT } from '../utils/watchlist';

export default function WatchlistScreen({ navigation, isPro }) {
  const [watchedIds, setWatchedIds] = useState(null);
  const [data,        setData]      = useState({});

  const load = useCallback(async () => {
    const ids = await getWatchlist();
    setWatchedIds(ids);
    const faults = FAULTS.filter(f => ids.includes(f.id));
    const results = {};
    await Promise.all(faults.map(async f => {
      const [prob, activity] = await Promise.all([
        estimateFaultProbabilityQuick(f, 0, 3),
        estimateActivityScore(f),
      ]);
      results[f.id] = { prob: prob.probability, activity };
    }));
    setData(results);
  }, []);

  // Refetch whenever this screen regains focus, since the watchlist can
  // change from FaultDetailScreen while this screen stays mounted underneath.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleRemove = async (faultId) => {
    const next = await removeFromWatchlist(faultId);
    setWatchedIds(next);
  };

  const watchedFaults = FAULTS.filter(f => (watchedIds || []).includes(f.id));

  return (
    <View style={s.container}>
      {watchedIds === null ? (
        <ActivityIndicator color="#58a6ff" style={{ marginTop: 40 }} />
      ) : watchedFaults.length === 0 ? (
        <View style={s.emptyState}>
          <Text style={s.emptyIcon}>⭐</Text>
          <Text style={s.emptyTitle}>No faults watched yet</Text>
          <Text style={s.emptyText}>Tap the star on any fault's detail screen to add it here.</Text>
        </View>
      ) : (
        <ScrollView>
          {!isPro && (
            <View style={s.capBanner}>
              <Text style={s.capBannerText}>
                {watchedFaults.length}/{WATCHLIST_FREE_LIMIT} faults watched (free limit)
                {watchedFaults.length >= WATCHLIST_FREE_LIMIT ? ' — ' : ''}
              </Text>
              {watchedFaults.length >= WATCHLIST_FREE_LIMIT && (
                <TouchableOpacity onPress={() => navigation.navigate('ProTab')}>
                  <Text style={s.capBannerLink}>Upgrade for unlimited →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {watchedFaults.map(f => {
            const d = data[f.id];
            const risk = d ? getRisk(d.prob) : null;
            return (
              <TouchableOpacity
                key={f.id}
                style={s.card}
                onPress={() => navigation.navigate('FaultDetail', { faultId: f.id, tfIdx: 0, magIdx: 3 })}
              >
                <View style={s.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.faultName}>{f.flag} {f.label}</Text>
                    <Text style={s.faultRegion}>{f.region} · <Text style={{ color: TYPE_COLORS[f.type] }}>{f.type}</Text></Text>
                  </View>
                  <TouchableOpacity onPress={() => handleRemove(f.id)} style={s.removeBtn}>
                    <Text style={s.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
                {d ? (
                  <>
                    <View style={s.statsRow}>
                      <View>
                        <Text style={s.statLabel}>HISTORICAL LIKELIHOOD (24h, M5.0+)</Text>
                        <Text style={[s.statValue, { color: risk.text }]}>{(d.prob * 100).toFixed(1)}%</Text>
                      </View>
                      <View>
                        <Text style={s.statLabel}>REAL-TIME SIGNAL</Text>
                        <Text style={[s.statValue, { color: getRisk(d.activity.activityScore / 100).text }]}>{d.activity.activityScore.toFixed(0)}/100</Text>
                      </View>
                    </View>
                    <Text style={s.summary}>💬 {generateActivitySummary(f, d.activity)}</Text>
                  </>
                ) : (
                  <ActivityIndicator color="#58a6ff" style={{ marginVertical: 8 }} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#07090f' },
  emptyState:   { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  emptyIcon:    { fontSize: 40, marginBottom: 12 },
  emptyTitle:   { fontSize: 14, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace', marginBottom: 6 },
  emptyText:    { fontSize: 12, color: '#6e7681', fontFamily: 'monospace', textAlign: 'center' },
  capBanner:    { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', margin: 14, marginBottom: 0, padding: 10, backgroundColor: '#1a1225', borderRadius: 7, borderWidth: 1, borderColor: '#7c3aed55' },
  capBannerText:{ fontSize: 10, color: '#a78bfa', fontFamily: 'monospace' },
  capBannerLink:{ fontSize: 10, color: '#58a6ff', fontFamily: 'monospace', fontWeight: '700' },
  card:         { margin: 14, marginBottom: 0, backgroundColor: '#0f1318', borderRadius: 10, borderWidth: 1, borderColor: '#1e2530', padding: 14 },
  cardHeader:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  faultName:    { fontSize: 14, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  faultRegion:  { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 2 },
  removeBtn:    { padding: 6 },
  removeBtnText:{ fontSize: 14, color: '#6e7681', fontFamily: 'monospace' },
  statsRow:     { flexDirection: 'row', gap: 24, marginBottom: 10 },
  statLabel:    { fontSize: 8, color: '#6e7681', letterSpacing: 0.8, fontFamily: 'monospace' },
  statValue:    { fontSize: 18, fontWeight: '800', fontFamily: 'monospace', marginTop: 2 },
  summary:      { fontSize: 11, color: '#c9d1d9', fontFamily: 'monospace', lineHeight: 16 },
});
