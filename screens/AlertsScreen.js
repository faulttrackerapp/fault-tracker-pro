import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Switch, StyleSheet, Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { MAG_VALUES, MAG_OPTIONS } from '../constants/faults';
import { fetchNearbyEvents, magColor, timeAgo } from '../utils/seismic';
import { registerForPushNotifications, startAlertPolling } from '../utils/notifications';

export default function AlertsScreen({ isPro, onUpgrade }) {
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [minMagIdx,     setMinMagIdx]     = useState(1);
  const [radiusKm,      setRadiusKm]      = useState(200);
  const [location,      setLocation]      = useState(null);
  const [nearbyEvents,  setNearbyEvents]  = useState([]);
  const [pushToken,     setPushToken]     = useState(null);
  const [status,        setStatus]        = useState('Alerts off');
  const stopPolling = useRef(null);

  const RADIUS_OPTIONS = [50, 100, 200, 500];

  const requestLocation = async () => {
    const { status: s } = await Location.requestForegroundPermissionsAsync();
    if (s !== 'granted') {
      Alert.alert('Location Required', 'Enable location to receive proximity alerts.');
      return null;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setLocation(loc.coords);
    return loc.coords;
  };

  const loadNearby = async (coords) => {
    if (!coords) return;
    try {
      const events = await fetchNearbyEvents(coords.latitude, coords.longitude, radiusKm, MAG_VALUES[minMagIdx], 7);
      setNearbyEvents(events.slice(0, 10));
    } catch (e) {
      console.log('Nearby fetch error', e);
    }
  };

  const toggleAlerts = async (val) => {
    if (!isPro && val) {
      onUpgrade?.();
      return;
    }
    if (val) {
      const coords = await requestLocation();
      if (!coords) return;
      const token = await registerForPushNotifications();
      setPushToken(token);
      await loadNearby(coords);
      const cleanup = startAlertPolling({
        userLat:  coords.latitude,
        userLon:  coords.longitude,
        minMag:   MAG_VALUES[minMagIdx],
        radiusKm,
        onAlert:  () => loadNearby(coords),
      });
      stopPolling.current = cleanup;
      setAlertsEnabled(true);
      setStatus(`Monitoring ${radiusKm} km radius · M${MAG_VALUES[minMagIdx]}+`);
    } else {
      if (stopPolling.current) { stopPolling.current(); stopPolling.current = null; }
      setAlertsEnabled(false);
      setStatus('Alerts off');
    }
  };

  useEffect(() => {
    if (location) loadNearby(location);
  }, [radiusKm, minMagIdx]);

  return (
    <View style={s.container}>
      <ScrollView>
        {/* Alert Toggle Card */}
        <View style={[s.card, alertsEnabled && s.cardActive]}>
          <View style={s.cardHeader}>
            <View>
              <Text style={s.cardTitle}>🔔 PROXIMITY ALERTS</Text>
              <Text style={s.cardStatus}>{status}</Text>
            </View>
            <Switch
              value={alertsEnabled}
              onValueChange={toggleAlerts}
              trackColor={{ false: '#30363d', true: '#22c55e' }}
              thumbColor={alertsEnabled ? '#fff' : '#8b949e'}
            />
          </View>
          {!isPro && (
            <TouchableOpacity style={s.proPrompt} onPress={onUpgrade}>
              <Text style={s.proPromptText}>⭐ Pro feature — tap to upgrade</Text>
            </TouchableOpacity>
          )}
          {pushToken && (
            <Text style={s.tokenNote}>✅ Push notifications registered</Text>
          )}
        </View>

        {/* Config */}
        <Text style={s.sectionTitle}>ALERT RADIUS</Text>
        <View style={s.pillRow}>
          {RADIUS_OPTIONS.map(r => (
            <TouchableOpacity key={r} style={[s.pill, radiusKm === r && s.pillActive]} onPress={() => setRadiusKm(r)}>
              <Text style={[s.pillText, radiusKm === r && s.pillTextActive]}>{r} km</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.sectionTitle}>MIN MAGNITUDE</Text>
        <View style={s.pillRow}>
          {MAG_OPTIONS.map((m, i) => (
            <TouchableOpacity key={m} style={[s.pill, minMagIdx === i && s.pillActive]} onPress={() => setMinMagIdx(i)}>
              <Text style={[s.pillText, minMagIdx === i && s.pillTextActive]}>{m}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Location */}
        {location && (
          <View style={s.locCard}>
            <Text style={s.locTitle}>📍 YOUR LOCATION</Text>
            <Text style={s.locCoords}>{location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}°</Text>
          </View>
        )}

        {!location && (
          <TouchableOpacity style={s.locBtn} onPress={requestLocation}>
            <Text style={s.locBtnText}>📍 DETECT MY LOCATION</Text>
          </TouchableOpacity>
        )}

        {/* Nearby Events */}
        {nearbyEvents.length > 0 && (
          <>
            <Text style={s.sectionTitle}>⚡ NEARBY EVENTS (LAST 7 DAYS · {radiusKm} KM)</Text>
            {nearbyEvents.map(ev => {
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
                  <Text style={s.eventDepth}>Depth: {ev.geometry?.coordinates?.[2]?.toFixed(0) ?? '?'} km</Text>
                </View>
              );
            })}
          </>
        )}

        {nearbyEvents.length === 0 && location && (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>✅ No recent events near you in the last 7 days.</Text>
          </View>
        )}

        <View style={s.footer}>
          <Text style={s.footerText}>
            Alerts poll USGS every 5 minutes while app is open.{'\n'}
            Background push notifications require Pro + device support.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container:     { flex: 1, backgroundColor: '#07090f' },
  card:          { margin: 14, backgroundColor: '#0f1318', borderRadius: 10, padding: 16, borderWidth: 1, borderColor: '#1e2530' },
  cardActive:    { borderColor: '#22c55e55', backgroundColor: '#081510' },
  cardHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle:     { fontSize: 13, color: '#f0f6fc', fontWeight: '700', fontFamily: 'monospace' },
  cardStatus:    { fontSize: 10, color: '#6e7681', marginTop: 3, fontFamily: 'monospace' },
  proPrompt:     { marginTop: 10, padding: 8, backgroundColor: '#1a1225', borderRadius: 6, borderWidth: 1, borderColor: '#7c3aed55', alignItems: 'center' },
  proPromptText: { color: '#a78bfa', fontSize: 11, fontFamily: 'monospace' },
  tokenNote:     { fontSize: 10, color: '#22c55e', marginTop: 8, fontFamily: 'monospace' },
  sectionTitle:  { fontSize: 10, color: '#6e7681', letterSpacing: 1.2, marginHorizontal: 14, marginTop: 16, marginBottom: 7, fontFamily: 'monospace' },
  pillRow:       { flexDirection: 'row', gap: 6, paddingHorizontal: 14 },
  pill:          { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 5, borderWidth: 1, borderColor: '#30363d' },
  pillActive:    { backgroundColor: '#1f2937', borderColor: '#58a6ff' },
  pillText:      { fontSize: 11, color: '#6e7681', fontFamily: 'monospace' },
  pillTextActive:{ color: '#58a6ff' },
  locCard:       { margin: 14, padding: 12, backgroundColor: '#0f1318', borderRadius: 7, borderWidth: 1, borderColor: '#30363d' },
  locTitle:      { fontSize: 10, color: '#6e7681', fontFamily: 'monospace', marginBottom: 4 },
  locCoords:     { fontSize: 13, color: '#58a6ff', fontFamily: 'monospace' },
  locBtn:        { margin: 14, padding: 12, backgroundColor: '#161b22', borderRadius: 7, borderWidth: 1, borderColor: '#30363d', alignItems: 'center' },
  locBtnText:    { color: '#58a6ff', fontSize: 12, fontFamily: 'monospace' },
  eventCard:     { marginHorizontal: 14, marginBottom: 5, backgroundColor: '#0f1318', borderRadius: 7, padding: 10, borderLeftWidth: 3 },
  eventRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  eventMag:      { fontSize: 14, fontWeight: '700', fontFamily: 'monospace' },
  eventPlace:    { flex: 1, fontSize: 11, color: '#c9d1d9', fontFamily: 'monospace' },
  eventTime:     { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  eventDepth:    { fontSize: 10, color: '#6e7681', fontFamily: 'monospace' },
  emptyCard:     { margin: 14, padding: 14, backgroundColor: '#081510', borderRadius: 7, borderWidth: 1, borderColor: '#22c55e33', alignItems: 'center' },
  emptyText:     { color: '#4ade80', fontSize: 12, fontFamily: 'monospace' },
  footer:        { margin: 14, padding: 10, backgroundColor: '#0f1318', borderRadius: 6 },
  footerText:    { fontSize: 9, color: '#4a5568', fontFamily: 'monospace', lineHeight: 16 },
});
