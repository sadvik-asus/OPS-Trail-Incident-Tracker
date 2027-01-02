export function getOpenDurationLabel(createdAt, now = Date.now()) {
  const createdTime = new Date(createdAt).getTime();
  if (!Number.isFinite(createdTime)) return 'unknown duration';

  const minutesOpen = Math.max(0, Math.floor((now - createdTime) / 60000));
  const days = Math.floor(minutesOpen / 1440);
  const hours = Math.floor((minutesOpen % 1440) / 60);
  const minutes = minutesOpen % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function isCriticalIncidentOverdue(incident, now = Date.now()) {
  return incident.status !== 'Resolved'
    && incident.severity === 'Critical'
    && now - new Date(incident.createdAt).getTime() > 60 * 60 * 1000;
}
