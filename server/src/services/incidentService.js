import mongoose from 'mongoose';
import Incident from '../models/Incident.js';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function ownerQuery(principal) {
  if (principal.kind === 'guest') {
    return {
      guestOwner: principal.id,
      guestExpiresAt: { $gt: new Date() },
    };
  }
  return { guestOwner: { $exists: false } };
}

async function findIncident(id, principal) {
  if (!mongoose.isValidObjectId(id)) {
    throw httpError(400, 'Invalid incident id');
  }

  const incident = await Incident.findOne({ _id: id, ...ownerQuery(principal) });
  if (!incident) {
    throw httpError(404, 'Incident not found');
  }
  return incident;
}

export async function createIncident(data, principal) {
  const incidentData = { ...data };
  delete incidentData.guestOwner;
  delete incidentData.guestExpiresAt;
  if (principal.kind === 'guest') {
    incidentData.guestOwner = principal.id;
    incidentData.guestExpiresAt = principal.expiresAt;
  }
  return Incident.create(incidentData);
}

export async function listIncidents({
  principal,
  search,
  status,
  severity,
  page = 1,
  limit = 10,
} = {}) {
  const query = ownerQuery(principal);

  if (search) {
    const searchRegex = new RegExp(search, 'i');
    query.$or = [{ title: searchRegex }, { service: searchRegex }];
  }
  if (status) query.status = status;
  if (severity) query.severity = severity;

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.max(1, Number.parseInt(limit, 10) || 10);
  const [incidents, total] = await Promise.all([
    Incident.find(query)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    Incident.countDocuments(query),
  ]);

  return {
    incidents,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
}

export async function getIncidentById(id, principal) {
  return findIncident(id, principal);
}

export async function updateIncident(id, data, principal) {
  if (Object.prototype.hasOwnProperty.call(data, 'resolvedAt')) {
    throw httpError(400, 'Cannot set resolvedAt directly');
  }
  if (Object.prototype.hasOwnProperty.call(data, 'timeline')) {
    throw httpError(400, 'Cannot set timeline directly');
  }

  const incident = await findIncident(id, principal);
  if (Object.prototype.hasOwnProperty.call(data, 'status') && data.status !== incident.status) {
    Incident.validateTransition(incident.status, data.status, data.fixNote);
  }

  for (const field of ['title', 'service', 'severity', 'description', 'status', 'fixNote']) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      incident[field] = data[field];
    }
  }

  await incident.save();
  return incident;
}

export async function deleteIncident(id, principal) {
  if (principal.kind === 'guest') {
    throw httpError(403, 'Guests cannot delete incidents');
  }
  const incident = await findIncident(id, principal);
  await incident.deleteOne();
  return incident;
}

export async function addTimelineNote(id, note, at, principal) {
  const incident = await findIncident(id, principal);
  incident.timeline.push({ note, at: at || new Date() });
  await incident.save();
  return incident;
}

export async function computeStats(principal) {
  const incidents = await Incident.find(ownerQuery(principal));
  const bySeverity = { Low: 0, Medium: 0, High: 0, Critical: 0 };
  const resolutionTimes = [];

  for (const incident of incidents) {
    if (incident.status !== 'Resolved') {
      bySeverity[incident.severity] = (bySeverity[incident.severity] || 0) + 1;
    }

    if (incident.status === 'Resolved' && incident.resolvedAt) {
      resolutionTimes.push(
        Math.max(0, incident.resolvedAt.getTime() - incident.createdAt.getTime())
      );
    }
  }

  const avgResolutionTime = resolutionTimes.length
    ? Math.round(
        resolutionTimes.reduce((total, duration) => total + duration, 0)
          / resolutionTimes.length
          / 1000
      )
    : 0;

  return {
    bySeverity,
    avgResolutionTime,
    totalResolved: resolutionTimes.length,
    totalCreated: incidents.length,
  };
}

export const incidentService = {
  create: createIncident,
  getAll: listIncidents,
  getById: getIncidentById,
  update: updateIncident,
  delete: deleteIncident,
  addTimelineNote,
  computeStats,
};

export default incidentService;
