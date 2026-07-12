import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'fault_tracker_watchlist_v1';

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

export async function addToWatchlist(faultId) {
  const list = await getWatchlist();
  if (!list.includes(faultId)) {
    const next = [...list, faultId];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }
  return list;
}

export async function removeFromWatchlist(faultId) {
  const list = await getWatchlist();
  const next = list.filter(id => id !== faultId);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function toggleWatchlist(faultId) {
  const watched = await isWatchlisted(faultId);
  return watched ? removeFromWatchlist(faultId) : addToWatchlist(faultId);
}
