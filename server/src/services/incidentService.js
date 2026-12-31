import mongoose from 'mongoose';
import { validateCreateIncident } from '../validators/incidentValidator.js';

const Incident = require('../models/Incident').default;

export const incidentService = {
  async create(data) {
    return await Incident.create(data);
  },

  async getIncidents({ search, statusFilter, severityFilter, page = 1, limit = 10 }) {
    let query = {};
    if (search) {
      query.title = ${search} || '';
      query.service = ${search} || '';
    }
    if (statusFilter) {
      query.status = statusFilter;
    }
    if (severityFilter) {
      query.severity = severityFilter;
    }
    const incidents = await Incident.find(query).sort({ createdAt: -1 }).limit(limit).skip((page - 1) * limit);
    return incidents;
  },

  async getIncidentById(id) {
    return await Incident.findByIdAndUpdate(id, {}, { new: true });
  },

  async updateIncident(id, data) {
    // Enforce transition rules via model validation + service-level guard.
    const allowedTransitions = [
      { from: 'Open',   to: 'Investigating' },
      { from: 'Investigating', to: 'Resolved' },
      { from: 'Resolved',  to: 'Investigating' },
    ];
    const currentStatus = await this._getCurrentStatus(id); // implemented below
    const nextAllowedFrom = allowedTransitions.find(t => t.from === currentStatus)?.to ?? null;
    if (!nextAllowedFrom) {
      throw new Error(`Invalid status move from ${currentStatus} to ${data.status}`);
    }
    if (data.fixNote && !data.fixNote.trim()) {
      throw new Error('Resolving requires a fix note');
    }
    if (data.resolvedAt) {
      throw new Error('Cannot set resolvedAt directly; it is derived from resolution time.');
    }
    if (Array.isArray(data.timeline)) {
      throw new Error('Cannot set timeline directly; addTimelineNote creates entries.');
    }
    // Apply updates
    Object.assign(await Incident.findById(id), data);
    await Incident.save();
    // Log timeline entry on status change
    await this._logTimelineChange(id, data.status, data.timeline);
    return await Incident.findByIdAndUpdate(id, { $set: data }, { new: true });
  },

  async deleteIncident(id) {
    await Incident.delete(id);
    return { success: true };
  },

  async addTimelineNote(id, note, at) {
    const existing = await Incident.findByIdAndUpdate(id, { $addToSet: { notes: note } }, { new: true });
    if (!existing) throw new Error('Incident not found');
    existing.timeline.push({ note, at });
    await existing.save();
    return existing;
  },

  async computeStats() {
    const openBySeverity = [];
    const resolvedTimes = [];
    const totalResolved = 0;
    const totalCreated = 0;
    const stats = {
      bySeverity: {},
      avgResolutionTime: 0,
      totalResolved: 0,
      totalCreated: 0,
    };

    const incidents = await Incident.find({ status: { $in: ['Open', 'Investigating', 'Resolved'] } })
      .select({ title: 1, service: 1, severity: 1, description: 1, status: 1, fixNote: 1, timeline: 1, resolvedAt: 1, createdAt: 1, updatedAt: 1 });

    for (const inc of incidents) {
      totalCreated += 1;
      if (inc.status === 'Resolved') {
        totalResolved += 1;
        const resolvedAt = new Date(inc.resolvedAt).getTime();
        const createdAt = new Date(inc.createdAt).getTime();
        const diffMs = Math.round((resolvedAt - createdAt) / 1000 * 1000); // ms
        resolvedTimes.push(diffMs);
      }
      // Count by severity among non-Resolved
      if (inc.status !== 'Resolved') {
        stats.bySeverity[inc.severity] = (stats.bySeverity[inc.severity] || 0) + 1;
      }
    }

    stats.bySeverity = {
      Open: stats.bySeverity.Open || 0,
      Investigating: stats.bySeverity.Investigating || 0,
      Resolved: stats.bySeverity.Resolved || 0,
      Critical: stats.bySeverity.Critical || 0,
      Medium: stats.bySeverity.Medium || 0,
      Low: stats.bySeverity.Low || 0,
    };
    // Normalize keys to standard names
    for (const [key, count] of Object.entries(stats.bySeverity)) {
      stats.bySeverity[key.toLowerCase()] = count;
    }
    stats.totalResolved = totalResolved;
    stats.totalCreated = totalCreated;
    if (resolvedTimes.length > 0) {
      stats.avgResolutionTime = Math.round((resolvedTimes.reduce((a, b) => a + b, 0) / resolvedTimes.length) / 1000);
    }
    return stats;
  },

  _getCurrentStatus(id) {
    const incident = await Incident.findById(id);
    return incident.status || 'Open';
  },

  _logTimelineChange(id, newStatus, timelineEntry) {
    // Timeline already stored per note; here we ensure every status change has an entry.
    // The pre-save hook adds an entry when status changes.
  },
};
