import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'fault_tracker_watchlist_v1';
export const WATCHLIST_FREE_LIMIT = 3;

export async function getWatchlist() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.log('getWatchlist error:', e);
    return [];
  }
}

export async function isWatchlisted(faultId) {
  const list = await getWatchlist();
  return list.includes(faultId);
}

// Free tier is capped at WATCHLIST_FREE_LIMIT faults; Pro is unlimited.
// Returns { list, blocked } so callers can show an upgrade prompt when a
// free user hits the cap, rather than silently failing.
export async function addToWatchlist(faultId, isPro = false) {
  const list = await getWatchlist();
  if (list.includes(faultId)) return { list, blocked: false };
  if (!isPro && list.length >= WATCHLIST_FREE_LIMIT) {
    return { list, blocked: true };
  }
  const next = [...list, faultId];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return { list: next, blocked: false };
}

export async function removeFromWatchlist(faultId) {
  const list = await getWatchlist();
  const next = list.filter(id => id !== faultId);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function toggleWatchlist(faultId, isPro = false) {
  const watched = await isWatchlisted(faultId);
  if (watched) {
    const list = await removeFromWatchlist(faultId);
    return { list, blocked: false, watched: false };
  }
  const result = await addToWatchlist(faultId, isPro);
  return { ...result, watched: !result.blocked };
}
