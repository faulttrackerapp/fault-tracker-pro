import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { estimateQuickActivityLevel } from './seismic';
import { getWatchlist } from './watchlist';
import { FAULTS } from '../constants/faults';

// ─── NOTIFICATION HANDLER ─────────────────────────────────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
});

// ─── REGISTER FOR PUSH ────────────────────────────────────────────────────────
export async function registerForPushNotifications() {
  if (!Device.isDevice) {
    console.log('Push notifications require a physical device.');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Push notification permission denied.');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('earthquake-alerts', {
      name: 'Earthquake Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#ef4444',
      sound: 'default',
    });
  }

  const token = (await Notifications.getExpoPushTokenAsync()).data;
  return token;
}

// ─── SEND LOCAL ALERT ────────────────────────────────────────────────────────
export async function sendEarthquakeAlert({ magnitude, place, depth, distanceKm }) {
  const urgency = magnitude >= 6.0 ? '🚨 STRONG' : magnitude >= 5.0 ? '⚠️ MODERATE' : '📳 LIGHT';
  const body    = distanceKm
    ? `${Math.round(distanceKm)} km from your location · Depth: ${depth?.toFixed(0) ?? '?'} km`
    : `${place} · Depth: ${depth?.toFixed(0) ?? '?'} km`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${urgency} M${magnitude.toFixed(1)} Earthquake`,
      body,
      data:  { magnitude, place },
      sound: 'default',
      color: '#ef4444',
    },
    trigger: null, // immediate
  });
}

// ─── BACKGROUND POLL (check every 5 min in app) ───────────────────────────────
export function startAlertPolling({ userLat, userLon, minMag, radiusKm, onAlert }) {
  const INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
  let lastSeenId = null;

  const poll = async () => {
    try {
      const end   = new Date().toISOString();
      const start = new Date(Date.now() - 10 * 60000).toISOString(); // last 10 min
      const url   =
        `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson` +
        `&starttime=${start}&endtime=${end}` +
        `&minmagnitude=${minMag}` +
        `&latitude=${userLat}&longitude=${userLon}&maxradiuskm=${radiusKm}` +
        `&orderby=time&limit=5`;
      const res  = await fetch(url);
      const json = await res.json();
      const events = json.features || [];

      for (const ev of events) {
        if (ev.id !== lastSeenId) {
          lastSeenId = ev.id;
          const p    = ev.properties;
          const coords = ev.geometry?.coordinates;
          const distanceKm = coords
            ? haversineKmLocal(userLat, userLon, coords[1], coords[0])
            : null;
          await sendEarthquakeAlert({
            magnitude:  p.mag,
            place:      p.place,
            depth:      coords?.[2],
            distanceKm,
          });
          if (onAlert) onAlert(ev);
        }
      }
    } catch (e) {
      console.log('Alert poll error:', e.message);
    }
  };

  poll(); // immediate first check
  const intervalId = setInterval(poll, INTERVAL_MS);
  return () => clearInterval(intervalId); // return cleanup function
}

// ─── WATCHLIST ACTIVITY POLL (foreground only) ────────────────────────────────
// True background monitoring (checking while the app is fully closed) would
// need a backend server on a schedule pushing via Expo's push service, or the
// OS's background-fetch APIs — which are unreliable, especially on iOS (no
// guaranteed interval, often throttled to hours). This polls reliably while
// the app is open/running, same pattern as startAlertPolling above. Notifies
// only on a real level transition INTO elevated/high, not on every poll.
export function startWatchlistPolling({ onAlert } = {}) {
  const INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
  const lastLevels = {};

  const poll = async () => {
    try {
      const ids = await getWatchlist();
      const faults = FAULTS.filter(f => ids.includes(f.id));
      for (const fault of faults) {
        const { level, ratio } = await estimateQuickActivityLevel(fault);
        const prevLevel = lastLevels[fault.id];
        if (prevLevel && prevLevel !== level && (level === 'elevated' || level === 'high')) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `${level === 'high' ? '🔴' : '🟡'} ${fault.label} activity ${level}`,
              body: `Recent activity is ${ratio.toFixed(1)}x its baseline rate.`,
              data:  { faultId: fault.id },
              sound: 'default',
              color: level === 'high' ? '#ef4444' : '#eab308',
            },
            trigger: null,
          });
          onAlert?.(fault, level);
        }
        lastLevels[fault.id] = level;
      }
    } catch (e) {
      console.log('Watchlist poll error:', e.message);
    }
  };

  poll(); // immediate first check
  const intervalId = setInterval(poll, INTERVAL_MS);
  return () => clearInterval(intervalId);
}

function haversineKmLocal(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
