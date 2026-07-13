import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

function csvEscape(value) {
  const str = String(value ?? '');
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function eventsToCSV(fault, events) {
  const header = ['Fault', 'Magnitude', 'Place', 'Time (UTC)', 'Depth (km)', 'Latitude', 'Longitude'];
  const rows = events.map(ev => {
    const p = ev.properties;
    const [lng, lat, depth] = ev.geometry?.coordinates || [];
    return [
      fault.label,
      p.mag?.toFixed(2) ?? '',
      p.place ?? '',
      p.time ? new Date(p.time).toISOString() : '',
      depth?.toFixed(1) ?? '',
      lat?.toFixed(4) ?? '',
      lng?.toFixed(4) ?? '',
    ].map(csvEscape).join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export async function exportEventsCSV(fault, events) {
  const csv = eventsToCSV(fault, events);
  const filename = `${fault.id}_events_${new Date().toISOString().slice(0, 10)}.csv`;
  const fileUri = FileSystem.cacheDirectory + filename;
  await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: `Export ${fault.label} events` });
  }
  return fileUri;
}
