import assert from 'node:assert/strict';
import test from 'node:test';
import { getOpenDurationLabel, isCriticalIncidentOverdue } from './incidentAge.js';

const now = Date.parse('2025-01-02T12:00:00.000Z');

test('formats unresolved incident age in minutes, hours, and days', () => {
  assert.equal(getOpenDurationLabel('2025-01-02T11:42:00.000Z', now), '18m');
  assert.equal(getOpenDurationLabel('2025-01-02T08:35:00.000Z', now), '3h 25m');
  assert.equal(getOpenDurationLabel('2024-12-31T10:00:00.000Z', now), '2d 2h');
  assert.equal(getOpenDurationLabel('not-a-date', now), 'unknown duration');
});

test('marks only Critical unresolved incidents open for more than one hour', () => {
  const incident = {
    createdAt: '2025-01-02T11:00:00.000Z',
    severity: 'Critical',
    status: 'Investigating',
  };
  assert.equal(isCriticalIncidentOverdue(incident, now), false);
  assert.equal(isCriticalIncidentOverdue({
    ...incident,
    createdAt: '2025-01-02T10:59:59.000Z',
  }, now), true);
  assert.equal(isCriticalIncidentOverdue({ ...incident, status: 'Resolved' }, now), false);
  assert.equal(isCriticalIncidentOverdue({ ...incident, severity: 'High' }, now), false);
});
