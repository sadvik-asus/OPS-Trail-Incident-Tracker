import {
  addTimelineNote,
  assignIncident,
  computeStats,
  createIncident,
  deleteIncident,
  exportIncidents,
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

function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export const exportAll = asyncHandler(async (req, res) => {
  const incidents = await exportIncidents({
    principal: req.principal,
    search: req.query.search,
    status: req.query.status,
    severity: req.query.severity,
    assignedToMe: req.query.assignedToMe,
  });
  const columns = [
    ['id', (incident) => incident._id],
    ['title', (incident) => incident.title],
    ['service', (incident) => incident.service],
    ['severity', (incident) => incident.severity],
    ['status', (incident) => incident.status],
    ['createdAt', (incident) => incident.createdAt?.toISOString()],
    ['assignedTo', (incident) => incident.assignedTo?.name || incident.assignedTo?.email],
    ['description', (incident) => incident.description],
  ];
  const rows = [
    columns.map(([header]) => csvCell(header)).join(','),
    ...incidents.map((incident) =>
      columns.map(([, value]) => csvCell(value(incident))).join(',')
    ),
  ];

  res
    .status(200)
    .type('text/csv')
    .attachment('incidents.csv')
    .send(`${rows.join('\r\n')}\r\n`);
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
