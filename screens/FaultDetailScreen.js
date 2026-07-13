import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  ActivityIndicator, StyleSheet, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FAULTS, MAG_OPTIONS, TIMEFRAMES, TF_DAYS, MAG_VALUES, TYPE_COLORS } from '../constants/faults';
import { estimateFaultProbability, estimateCharacteristicProbability, estimateActivityScore, computeDepthTrend, fetchUSGSFault, getRisk, magColor, timeAgo } from '../utils/seismic';
import { generateActivitySummary, generateChangeExplanation } from '../utils/summaries';
import { isWatchlisted, toggleWatchlist, WATCHLIST_FREE_LIMIT } from '../utils/watchlist';
import { exportEventsCSV } from '../utils/export';

export default function FaultDetailScreen({ route, navigation, isPro }) {
  const { faultId, tfIdx: initTf = 0, magIdx: initMag = 3 } = route.params || {};
  const [tfIdx,         setTfIdx]        = useState(initTf);
  const [magIdx,        setMagIdx]       = useState(initMag);
  const [liveEvents,    setLiveEvents]   = useState([]);
  const [modelData,     setModelData]    = useState(null);
  const [prob,          setProb]         = useState(0);
  const [loading,       setLoading]      = useState(true);
  const [activityData,  setActivityData] = useState(null);
  const [depthTrend,    setDepthTrend]   = useState(null);
  const [showAdvanced,  setShowAdvanced] = useState(false);
  const [watched,       setWatched]      = useState(false);
  const [changeExplanation, setChangeExplanation] = useState(null);
  const prevStateRef = useRef(null);

  const fault = FAULTS.find(f => f.id === faultId);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [events, model] = await Promise.all([
          fetchUSGSFault(fault.bbox, Math.min(MAG_VALUES[magIdx], 2.5), TF_DAYS[tfIdx]),
          estimateFaultProbability(fault, tfIdx, magIdx),
        ]);
        if (!cancelled) {
          setLiveEvents(events);
          setDepthTrend(computeDepthTrend(events));
          setProb(model.probability);
          setModelData(model);
          if (prevStateRef.current) {
            setChangeExplanation(generateChangeExplanation({
              prevProb: prevStateRef.current.prob, newProb: model.probability,
              prevMagIdx: prevStateRef.current.magIdx, newMagIdx: magIdx,
              prevTfIdx: prevStateRef.current.tfIdx, newTfIdx: tfIdx,
            }));
          }
          prevStateRef.current = { prob: model.probability, magIdx, tfIdx };
        }
      } catch {
        if (!cancelled) {
          const model = await estimateFaultProbability(fault, tfIdx, magIdx);
          setProb(model.probability);
          setModelData(model);
        }
      }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [faultId, tfIdx, magIdx]);

  // Activity score is independent of the timeframe/magnitude pill selection
  // (it's a real-time signal, not a forecast), so it only needs to refetch
  // when the fault itself changes — refetching it on every pill tap would be
  // wasteful (9 extra API calls) and pointless since the answer wouldn't change.
  useEffect(() => {
    let cancelled = false;
    estimateActivityScore(fault).then(data => { if (!cancelled) setActivityData(data); });
    return () => { cancelled = true; };
  }, [faultId]);

  useEffect(() => {
    let cancelled = false;
    isWatchlisted(faultId).then(v => { if (!cancelled) setWatched(v); });
    return () => { cancelled = true; };
  }, [faultId]);

  const handleToggleWatch = async () => {
    const result = await toggleWatchlist(faultId, isPro);
    if (result.blocked) {
      Alert.alert(
        'Watchlist Full',
        `Free accounts can watch up to ${WATCHLIST_FREE_LIMIT} faults. Upgrade to Pro for unlimited watchlists.`,
        [{ text: 'OK' }, { text: 'Upgrade', onPress: () => navigation.navigate('ProTab') }]
      );
      return;
    }
    setWatched(result.watched);
  };

  const handleExportCSV = async () => {
    if (!isPro) {
      Alert.alert(
        'Pro Feature',
        'CSV export of full event history is a Pro feature.',
        [{ text: 'OK' }, { text: 'Upgrade', onPress: () => navigation.navigate('ProTab') }]
      );
      return;
    }
    if (liveEvents.length === 0) {
      Alert.alert('Nothing to Export', 'No events in the current window.');
      return;
    }
    try {
      await exportEventsCSV(fault, liveEvents);
    } catch (e) {
      Alert.alert('Export Failed', e.message || 'Could not export events.');
    }
  };

  if (!fault) return <View style={s.container}><Text style={{ color: '#fff' }}>Fault not found.</Text></View>;

  const risk = getRisk(prob);
  const charData = estimateCharacteristicProbability(faultId, TF_DAYS[tfIdx] / 365);
  const charRisk = charData ? getRisk(charData.probability) : null;
  const visibleEvents = isPro ? liveEvents : liveEvents.slice(0, 3);

  return (
    <View style={s.container}>
      <ScrollView>
        {/* Prob Card */}
        <LinearGradient colors={[risk.bg, '#07090f']} style={s.probCard}>
          <Text style={s.probKicker}>HISTORICAL ACTIVITY LIKELIHOOD</Text>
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
            <Text style={s.liveNote}>📡 {liveEvents.length} real USGS events in this window (below)</Text>
          )}
          {!loading && prob >= 0.995 && modelData && (
            <Text style={s.saturationNote}>
              Near-certain at this setting — {MAG_OPTIONS[magIdx]} events are common here over {TIMEFRAMES[tfIdx]}
              (≈{modelData.expectedEvents >= 10 ? Math.round(modelData.expectedEvents) : modelData.expectedEvents.toFixed(1)} expected in this window).
              Try a higher magnitude or shorter timeframe for a more specific estimate.
            </Text>
          )}

          {/* Prob bar */}
          <View style={s.probBarBg}>
            <View style={[s.probBarFill, { width: `${prob * 100}%`, backgroundColor: risk.bar }]} />
          </View>

          {/* Fault meta */}
          <View style={s.faultMeta}>
            <View style={s.faultMetaRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.faultMetaName}>{fault.flag} {fault.label}</Text>
                <Text style={s.faultMetaRegion}>{fault.region}</Text>
                <Text style={[s.faultMetaType, { color: TYPE_COLORS[fault.type] }]}>{fault.type}</Text>
              </View>
              <TouchableOpacity style={s.watchBtn} onPress={handleToggleWatch}>
                <Ionicons name={watched ? 'star' : 'star-outline'} size={22} color={watched ? '#eab308' : '#6e7681'} />
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        {/* AI-style activity summary + change explanation */}
        {activityData && (
          <View style={s.summaryCard}>
            <Text style={s.summaryText}>💬 {generateActivitySummary(fault, activityData)}</Text>
          </View>
        )}
        {changeExplanation && (
          <View style={s.explanationCard}>
            <Text style={s.explanationText}>ℹ️ {changeExplanation}</Text>
          </View>
        )}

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
        <View style={s.eventsSectionHeader}>
          <Text style={[s.sectionTitle, { marginHorizontal: 0, marginTop: 0, marginBottom: 0 }]}>📡 NEARBY USGS EVENTS ({liveEvents.length})</Text>
          <TouchableOpacity style={s.exportBtn} onPress={handleExportCSV}>
            <Ionicons name={isPro ? 'download-outline' : 'lock-closed-outline'} size={12} color="#58a6ff" />
            <Text style={s.exportBtnText}>CSV</Text>
          </TouchableOpacity>
        </View>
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

        {/* Real-Time Signal Score — real signals kept separate from the probability itself */}
        <Text style={s.sectionTitle}>📈 REAL-TIME SIGNAL SCORE</Text>
        {!activityData ? (
          <ActivityIndicator color="#58a6ff" style={{ marginVertical: 12 }} />
        ) : (
          <View style={[s.methodCard, { borderColor: getRisk(activityData.activityScore / 100).bar + '66' }]}>
            <Text style={s.charIntro}>
              A separate, complementary indicator — not part of the Historical Activity Likelihood
              above. Averages four real "current vs. this fault's own baseline" signals. 0 means
              nothing unusual; 100 means all four signals are strongly elevated at once.
            </Text>
            <Text style={[s.charProb, { color: getRisk(activityData.activityScore / 100).text }]}>
              {activityData.activityScore.toFixed(0)}<Text style={{ fontSize: 20 }}>/100</Text>
            </Text>
            {showAdvanced && (
              <>
                <View style={s.methodRow}>
                  <Text style={s.methodLabel}>M5.0+ activity</Text>
                  <Text style={s.methodValue}>{activityData.raw.m5RecentCount} recent vs {activityData.raw.m5ExpectedCount.toFixed(1)} expected ({activityData.raw.m5Ratio.toFixed(1)}x)</Text>
                </View>
                <View style={s.methodRow}>
                  <Text style={s.methodLabel}>M6.0+ activity</Text>
                  <Text style={s.methodValue}>{activityData.raw.m6RecentCount} recent vs {activityData.raw.m6ExpectedCount.toFixed(1)} expected ({activityData.raw.m6Ratio.toFixed(1)}x)</Text>
                </View>
                <View style={s.methodRow}>
                  <Text style={s.methodLabel}>Seismic moment release</Text>
                  <Text style={s.methodValue}>{activityData.raw.momentRatio.toFixed(1)}x baseline</Text>
                </View>
                <View style={s.methodRow}>
                  <Text style={s.methodLabel}>Acceleration (7d vs 90d rate)</Text>
                  <Text style={s.methodValue}>{activityData.raw.growthRatio.toFixed(2)}x</Text>
                </View>
                <Text style={s.methodSubNote}>
                  {activityData.raw.growthWindows.map(w => `${w.days}d: ${w.count}ev (${w.ratio.toFixed(1)}x)`).join('   ')}
                </Text>
                {depthTrend && (
                  <View style={s.methodRow}>
                    <Text style={s.methodLabel}>Depth trend (informational)</Text>
                    <Text style={s.methodValue}>{depthTrend.deltaKm > 0 ? '+' : ''}{depthTrend.deltaKm.toFixed(1)} km ({depthTrend.deltaKm > 0 ? 'deeper' : 'shallower'}, n={depthTrend.sampleSize})</Text>
                  </View>
                )}
                <Text style={s.methodNote}>
                  Seismic moment uses the real Hanks-Kanamori relation (M0=10^(1.5M+9.1)), so large
                  events weigh far more than an event count alone. Acceleration compares the most
                  recent 7-day excess ratio to the 90-day baseline ratio — above 1x means activity
                  is concentrated in the very recent past, not just elevated-and-flat. Depth trend
                  is shown for transparency only — seismology has no settled rule for whether
                  shallowing or deepening implies more or less risk, so it isn't scored. All values
                  are real, live USGS data for this fault's region; this score is experimental and
                  independent of the Historical Activity Likelihood above.
                </Text>
              </>
            )}
          </View>
        )}

        {/* Characteristic earthquake forecast (fault-specific renewal model) */}
        {charData && (
          <>
            <Text style={s.sectionTitle}>🕐 CHARACTERISTIC EARTHQUAKE FORECAST</Text>
            <View style={[s.charCard, { borderColor: charRisk.bar + '66' }]}>
              <Text style={s.charIntro}>
                A different, more specific question: given how long it's been since this fault's
                last known major rupture, how likely is its <Text style={{ color: '#f0f6fc', fontWeight: '700' }}>next M{charData.magnitude}</Text> in this window?
              </Text>
              <Text style={[s.charProb, { color: charRisk.text }]}>{(charData.probability * 100).toFixed(1)}%</Text>
              <Text style={s.methodSubNote}>Last major rupture: {charData.lastRuptureYear} (M{charData.magnitude})</Text>
              {showAdvanced && (
                <>
                  <View style={s.methodRow}>
                    <Text style={s.methodLabel}>Elapsed vs. average recurrence</Text>
                    <Text style={s.methodValue}>{charData.elapsedYears} / {charData.recurrenceYears} yrs</Text>
                  </View>
                  <Text style={s.methodNote}>
                    Uses the Brownian Passage Time renewal model — the same standard methodology behind
                    published forecasts like UCERF's Bay Area estimates and GNS Science's Alpine Fault
                    forecast — applied here to a single characteristic segment with publicly available
                    parameters. This is a simplified, single-segment estimate, not an official hazard
                    assessment; agencies' integrated multi-segment models may differ and should be
                    treated as more authoritative for actual emergency planning.
                    {charData.note ? `\n\n${charData.note}` : ''}
                  </Text>
                </>
              )}
            </View>
          </>
        )}

        {/* Time-lapse playback entry point */}
        <TouchableOpacity style={s.timeLapseBtn} onPress={() => navigation.navigate('TimeLapse', { faultId })}>
          <Text style={s.timeLapseBtnText}>▶ TIME-LAPSE PLAYBACK (LAST 90 DAYS)</Text>
        </TouchableOpacity>

        {/* Advanced calculation details toggle */}
        <TouchableOpacity style={s.advancedToggle} onPress={() => setShowAdvanced(v => !v)}>
          <Text style={s.advancedToggleText}>{showAdvanced ? '▾ HIDE' : '▸ SHOW'} ADVANCED CALCULATION DETAILS</Text>
        </TouchableOpacity>

        {showAdvanced && modelData && (
          <>
            <Text style={s.sectionTitle}>📊 HOW THIS IS CALCULATED</Text>
            <View style={s.methodCard}>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Historical events analyzed</Text>
                <Text style={s.methodValue}>{modelData.historicalCount} (M{modelData.refMag}+, last {modelData.historicalYears} yrs)</Text>
              </View>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Data confidence</Text>
                <Text style={[s.methodValue, {
                  color: modelData.confidence === 'high' ? '#22c55e' : modelData.confidence === 'moderate' ? '#eab308' : '#f87171',
                }]}>{modelData.confidence.toUpperCase()}</Text>
              </View>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Regional b-value</Text>
                <Text style={s.methodValue}>
                  {modelData.bValue.toFixed(2)}{modelData.bValueIsDefault ? ' (global default)' : ` (n=${modelData.bValueSampleSize})`}
                </Text>
              </View>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Recent activity (7/14/30/90d blend)</Text>
                <Text style={s.methodValue}>{modelData.clusterMultiplier.toFixed(1)}x baseline</Text>
              </View>
              <Text style={s.methodSubNote}>
                {modelData.clusterWindows.map(w => `${w.days}d: ${w.count}ev (${w.ratio.toFixed(1)}x)`).join('   ')}
              </Text>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Microseismicity (M{modelData.microMag}+, 7/14/30/90d blend)</Text>
                <Text style={s.methodValue}>{modelData.microMultiplier.toFixed(1)}x baseline</Text>
              </View>
              <Text style={s.methodSubNote}>
                {modelData.microWindows.map(w => `${w.days}d: ${w.count}ev (${w.ratio.toFixed(1)}x)`).join('   ')}
              </Text>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Observed annual rate (M{modelData.refMag}+)</Text>
                <Text style={s.methodValue}>{modelData.lambdaRef.toFixed(3)}/yr</Text>
              </View>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Adjusted rate at {MAG_OPTIONS[magIdx]}</Text>
                <Text style={s.methodValue}>{modelData.lambdaTarget.toFixed(4)}/yr</Text>
              </View>
              <View style={s.methodRow}>
                <Text style={s.methodLabel}>Expected events in this window</Text>
                <Text style={s.methodValue}>≈{modelData.expectedEvents >= 10 ? Math.round(modelData.expectedEvents) : modelData.expectedEvents.toFixed(2)}</Text>
              </View>
              <Text style={s.methodNote}>
                Estimated with the Gutenberg-Richter frequency-magnitude relationship (using this
                region's own b-value where enough historical data exists) applied to real USGS
                earthquake data, adjusted for the stronger of two real activity signals — recent
                M{modelData.refMag}+ clustering and microseismicity (M{modelData.microMag}+), each blended across
                7/14/30/90-day windows to smooth out single-window noise — then combined with a
                standard Poisson probability model. This is a statistical estimate from real past
                activity — not a prediction. No scientific method can reliably forecast the timing of
                a specific earthquake.
              </Text>
            </View>
          </>
        )}

        <View style={s.footer}>
          <Text style={s.footerText}>⚠️ Probabilities are statistical estimates for educational use only. This app is not a substitute for official government/USGS emergency guidance.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#07090f' },
  probCard:        { padding: 20, paddingTop: 24 },
  probKicker:      { fontSize: 9, color: '#6e7681', letterSpacing: 1.8, marginBottom: 4, fontFamily: 'monospace', fontWeight: '700' },
  probLabel:       { fontSize: 10, letterSpacing: 1.6, marginBottom: 6, fontFamily: 'monospace' },
  probValue:       { fontSize: 58, fontWeight: '800', lineHeight: 62, fontFamily: 'monospace' },
  riskBadge:       { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 3, marginTop: 8 },
  riskLabel:       { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, fontFamily: 'monospace' },
  liveNote:        { fontSize: 10, color: '#58a6ff', marginTop: 8, fontFamily: 'monospace' },
  saturationNote:  { fontSize: 10, color: '#8b949e', marginTop: 8, fontFamily: 'monospace', lineHeight: 15 },
  probBarBg:       { height: 5, backgroundColor: '#07090f', borderRadius: 3, overflow: 'hidden', marginTop: 14 },
  probBarFill:     { height: '100%', borderRadius: 3 },
  faultMeta:       { marginTop: 14 },
  faultMetaRow:    { flexDirection: 'row', alignItems: 'flex-start' },
  watchBtn:        { padding: 6 },
  summaryCard:     { marginHorizontal: 14, marginTop: 12, padding: 12, backgroundColor: '#0f1318', borderRadius: 8, borderWidth: 1, borderColor: '#1e2530' },
  summaryText:     { fontSize: 12, color: '#c9d1d9', fontFamily: 'monospace', lineHeight: 18 },
  explanationCard: { marginHorizontal: 14, marginTop: 8, padding: 10, backgroundColor: '#0d1420', borderRadius: 7, borderWidth: 1, borderColor: '#1f2a3d' },
  explanationText: { fontSize: 11, color: '#8bb4e8', fontFamily: 'monospace', lineHeight: 16 },
  faultMetaName:   { fontSize: 14, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  faultMetaRegion: { fontSize: 11, color: '#8b949e', marginTop: 2, fontFamily: 'monospace' },
  faultMetaType:   { fontSize: 11, marginTop: 2, fontFamily: 'monospace' },
  controlRow:      { flexDirection: 'row', gap: 5, paddingHorizontal: 14, marginTop: 10 },
  pill:            { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  pillActive:      { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  pillText:        { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  pillTextActive:  { color: '#58a6ff' },
  sectionTitle:    { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, marginHorizontal: 14, marginTop: 18, marginBottom: 8, fontFamily: 'monospace' },
  eventsSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 14, marginTop: 18, marginBottom: 8 },
  exportBtn:       { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  exportBtnText:   { fontSize: 9, color: '#58a6ff', fontWeight: '700', fontFamily: 'monospace' },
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
  methodCard:      { marginHorizontal: 14, marginBottom: 6, backgroundColor: '#0f1318', borderRadius: 8, padding: 14, borderWidth: 1, borderColor: '#1e2530' },
  methodRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  methodLabel:     { fontSize: 11, color: '#8b949e', fontFamily: 'monospace', flex: 1 },
  methodValue:     { fontSize: 11, color: '#f0f6fc', fontFamily: 'monospace', fontWeight: '700' },
  methodNote:      { fontSize: 10, color: '#6e7681', marginTop: 4, fontFamily: 'monospace', lineHeight: 15 },
  methodSubNote:   { fontSize: 9, color: '#4a5568', marginBottom: 8, fontFamily: 'monospace' },
  timeLapseBtn:    { marginHorizontal: 14, marginTop: 12, marginBottom: 6, paddingVertical: 10, borderRadius: 7, backgroundColor: '#161b22', borderWidth: 1, borderColor: '#30363d', alignItems: 'center' },
  timeLapseBtnText:{ fontSize: 10, color: '#a78bfa', fontWeight: '700', letterSpacing: 1, fontFamily: 'monospace' },
  advancedToggle:  { marginHorizontal: 14, marginTop: 6, marginBottom: 6, paddingVertical: 10, borderRadius: 7, borderWidth: 1, borderColor: '#30363d', alignItems: 'center' },
  advancedToggleText: { fontSize: 10, color: '#58a6ff', fontWeight: '700', letterSpacing: 1, fontFamily: 'monospace' },
  charCard:        { marginHorizontal: 14, marginBottom: 6, backgroundColor: '#0f1318', borderRadius: 8, padding: 14, borderWidth: 1 },
  charIntro:       { fontSize: 11, color: '#8b949e', fontFamily: 'monospace', lineHeight: 16, marginBottom: 10 },
  charProb:        { fontSize: 36, fontWeight: '800', fontFamily: 'monospace', marginBottom: 10 },
  miniBarBg:       { height: 3, backgroundColor: '#07090f', borderRadius: 2, overflow: 'hidden' },
  miniBarFill:     { height: '100%', borderRadius: 2 },
  footer:          { margin: 14, padding: 10, backgroundColor: '#0f1318', borderRadius: 6 },
  footerText:      { fontSize: 9, color: '#4a5568', fontFamily: 'monospace' },
});
