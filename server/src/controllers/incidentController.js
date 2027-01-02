import {
  addTimelineNote,
  assignIncident,
  computeStats,
  createIncident,
  deleteIncident,
  getIncidentById,
  listIncidents,
  updateIncident,
} from '../services/incidentService.js';

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export const create = asyncHandler(async (req, res) => {
  const incident = await createIncident(req.body, req.principal);
  res.status(201).json({ success: true, data: incident });
});

export const getAll = asyncHandler(async (req, res) => {
  const result = await listIncidents({
    principal: req.principal,
    search: req.query.search,
    status: req.query.status,
    severity: req.query.severity,
    assignedToMe: req.query.assignedToMe,
    page: req.query.page,
    limit: req.query.limit,
  });
  res.status(200).json({ success: true, data: result });
});

export const assign = asyncHandler(async (req, res) => {
  const incident = await assignIncident(
    req.params.id,
    req.body.assignedTo,
    req.principal
  );
  res.status(200).json({ success: true, data: incident });
});

export const getById = asyncHandler(async (req, res) => {
  const incident = await getIncidentById(req.params.id, req.principal);
  res.status(200).json({ success: true, data: incident });
});

export const update = asyncHandler(async (req, res) => {
  const incident = await updateIncident(req.params.id, req.body, req.principal);
  res.status(200).json({ success: true, data: incident });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteIncident(req.params.id, req.principal);
  res.status(200).json({ success: true, data: null });
});

export const addNote = asyncHandler(async (req, res) => {
  const incident = await addTimelineNote(
    req.params.id,
    req.body.note,
    req.body.at,
    req.principal
  );
  res.status(200).json({ success: true, data: incident });
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await computeStats(req.principal);
  res.status(200).json({ success: true, data: stats });
});
