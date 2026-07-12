import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { FAULTS } from '../constants/faults';
import { fetchUSGSFault, magColor, timeAgo } from '../utils/seismic';

const LOOKBACK_DAYS = 90;
const SPEEDS = [1, 3, 10];

export default function TimeLapseScreen({ route }) {
  const { faultId } = route.params || {};
  const fault = FAULTS.find(f => f.id === faultId);
  const [events,   setEvents]   = useState(null);
  const [index,    setIndex]    = useState(0);
  const [playing,  setPlaying]  = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const timerRef = useRef(null);

  useEffect(() => {
    fetchUSGSFault(fault.bbox, 2.5, LOOKBACK_DAYS).then(raw => {
      const sorted = [...raw].sort((a, b) => a.properties.time - b.properties.time);
      setEvents(sorted);
    });
  }, [faultId]);

  useEffect(() => {
    if (!playing || !events) return;
    timerRef.current = setInterval(() => {
      setIndex(i => {
        if (i >= events.length) { setPlaying(false); return i; }
        return i + 1;
      });
    }, 600 / SPEEDS[speedIdx]);
    return () => clearInterval(timerRef.current);
  }, [playing, speedIdx, events]);

  if (!fault) return <View style={s.container}><Text style={{ color: '#fff' }}>Fault not found.</Text></View>;

  const visibleEvents = events ? events.slice(0, index) : [];
  const currentEvent = index > 0 && events ? events[index - 1] : null;
  const centerLat = fault.trace.reduce((s, p) => s + p.lat, 0) / fault.trace.length;
  const centerLng = fault.trace.reduce((s, p) => s + p.lng, 0) / fault.trace.length;

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>▶ TIME-LAPSE · {fault.flag} {fault.label}</Text>
        <Text style={s.headerSub}>Real USGS events, last {LOOKBACK_DAYS} days (M2.5+)</Text>
      </View>

      {!events ? (
        <ActivityIndicator color="#58a6ff" style={{ marginTop: 40 }} />
      ) : events.length === 0 ? (
        <View style={s.emptyState}>
          <Text style={s.emptyText}>No M2.5+ events in the last {LOOKBACK_DAYS} days for this fault.</Text>
        </View>
      ) : (
        <>
          <MapView
            style={s.map}
            initialRegion={{ latitude: centerLat, longitude: centerLng, latitudeDelta: 6, longitudeDelta: 6 }}
          >
            <Polyline coordinates={fault.trace.map(p => ({ latitude: p.lat, longitude: p.lng }))} strokeColor="#58a6ff88" strokeWidth={2} />
            {visibleEvents.map(ev => {
              const [lng, lat, depth] = ev.geometry.coordinates;
              const mc = magColor(ev.properties.mag);
              const isLatest = ev.id === currentEvent?.id;
              return (
                <Marker key={ev.id} coordinate={{ latitude: lat, longitude: lng }}>
                  <View style={[s.dot, { backgroundColor: mc, width: isLatest ? 16 : 8, height: isLatest ? 16 : 8, borderRadius: isLatest ? 8 : 4 }]} />
                </Marker>
              );
            })}
          </MapView>

          <View style={s.infoBar}>
            {currentEvent ? (
              <Text style={s.infoText}>
                <Text style={{ color: magColor(currentEvent.properties.mag), fontWeight: '800' }}>M{currentEvent.properties.mag?.toFixed(1)}</Text>
                {' '}{currentEvent.properties.place} · {timeAgo(currentEvent.properties.time)}
              </Text>
            ) : (
              <Text style={s.infoText}>Press play to start playback</Text>
            )}
            <Text style={s.progressText}>{index} / {events.length} events</Text>
          </View>

          <View style={s.controls}>
            <TouchableOpacity style={s.controlBtn} onPress={() => setIndex(0)}>
              <Text style={s.controlBtnText}>⏮</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.controlBtn, s.playBtn]} onPress={() => setPlaying(p => !p)}>
              <Text style={s.controlBtnText}>{playing ? '⏸' : '▶'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.controlBtn} onPress={() => setSpeedIdx(i => (i + 1) % SPEEDS.length)}>
              <Text style={s.controlBtnText}>{SPEEDS[speedIdx]}x</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#07090f' },
  header:      { paddingTop: 56, paddingBottom: 12, paddingHorizontal: 18, backgroundColor: '#0d1117', borderBottomWidth: 1, borderBottomColor: '#21262d' },
  headerTitle: { fontSize: 13, fontWeight: '800', color: '#f0f6fc', fontFamily: 'monospace' },
  headerSub:   { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 2 },
  map:         { flex: 1 },
  dot:         { borderWidth: 1, borderColor: '#fff' },
  infoBar:     { padding: 12, backgroundColor: '#0d1117', borderTopWidth: 1, borderTopColor: '#21262d' },
  infoText:    { fontSize: 12, color: '#c9d1d9', fontFamily: 'monospace' },
  progressText:{ fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginTop: 4 },
  controls:    { flexDirection: 'row', gap: 10, padding: 14, backgroundColor: '#0d1117' },
  controlBtn:  { flex: 1, paddingVertical: 12, alignItems: 'center', backgroundColor: '#161b22', borderRadius: 8, borderWidth: 1, borderColor: '#30363d' },
  playBtn:     { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  controlBtnText: { fontSize: 16, color: '#58a6ff', fontFamily: 'monospace' },
  emptyState:  { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  emptyText:   { fontSize: 12, color: '#6e7681', fontFamily: 'monospace', textAlign: 'center' },
});
