export function formatPct(value) {
  if (value === null || value === undefined) return '—';
  return `${Number(value).toFixed(1)}%`;
}

export function formatMs(value) {
  if (value === null || value === undefined) return '—';
  if (value < 1000) return `${Math.round(value)} ms`;
  return `${(value / 1000).toFixed(1)} s`;
}

export function formatDuration(value) {
  if (value === null || value === undefined) return '—';
  const seconds = Math.max(0, Math.round(value / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function formatWhen(value) {
  if (!value) return 'Not checked yet';
  return new Date(value).toLocaleString();
}

export function formatSince(value) {
  if (!value) return 'just now';
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function alertName(item) {
  if (item?.serviceName) return item.serviceName;
  return String(item?.title || 'Website')
    .replace(/ is not working$/, '')
    .replace(/ is working again$/, '');
}

export function alertStatus(item) {
  return item?.kind === 'down' ? 'Not working' : 'Working again';
}
