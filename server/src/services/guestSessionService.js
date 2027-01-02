import GuestSession from '../models/GuestSession.js';
import Incident from '../models/Incident.js';

const DEMO_INCIDENTS = [
  {
    title: 'Elevated checkout latency',
    service: 'Checkout API',
    severity: 'High',
    description: 'P95 latency increased after a deployment; the team is reviewing database query timings.',
    status: 'Investigating',
    timeline: [{ note: 'On-call engineer began reviewing recent changes.' }],
  },
  {
    title: 'Intermittent payment webhook retries',
    service: 'Payments',
    severity: 'Medium',
    description: 'A downstream provider is returning occasional timeouts. Retries are succeeding.',
    status: 'Open',
    timeline: [{ note: 'Incident created' }],
  },
  {
    title: 'Search index refresh delayed',
    service: 'Catalog Search',
    severity: 'Low',
    description: 'The latest catalog updates are taking longer than usual to appear in search results.',
    status: 'Resolved',
    fixNote: 'Restarted the index worker and confirmed the queue is draining.',
    resolvedAt: new Date(),
    timeline: [{ note: 'Demo incident resolved by restarting the index worker.' }],
  },
];

export async function createGuestSession() {
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  const guestSession = await GuestSession.create({ expiresAt });
  try {
    await Incident.insertMany(
      DEMO_INCIDENTS.map((incident) => ({
        ...incident,
        guestOwner: guestSession._id,
        guestExpiresAt: expiresAt,
      }))
    );
    return guestSession;
  } catch (error) {
    await Promise.all([
      Incident.deleteMany({ guestOwner: guestSession._id }),
      guestSession.deleteOne(),
    ]);
    throw error;
  }
}

export async function expireGuestSession(guestId) {
  await GuestSession.findByIdAndDelete(guestId);
  await Incident.deleteMany({ guestOwner: guestId });
}
