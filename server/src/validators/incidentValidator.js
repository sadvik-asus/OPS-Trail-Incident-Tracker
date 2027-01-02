const STATUSES = ['Open', 'Investigating', 'Resolved'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function requireText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw validationError(`${field} is required`);
  }
  if (value.trim().length > maxLength) {
    throw validationError(`${field} must be at most ${maxLength} characters`);
  }
}

export function validateCreateIncident(data = {}) {
  requireText(data.title, 'title', 200);
  requireText(data.service, 'service', 100);
  requireText(data.description, 'description', 10000);

  if (!SEVERITIES.includes(data.severity)) {
    throw validationError(`severity must be one of: ${SEVERITIES.join(', ')}`);
  }
  if (data.status !== undefined && !STATUSES.includes(data.status)) {
    throw validationError(`status must be one of: ${STATUSES.join(', ')}`);
  }
  if (data.status === 'Resolved' && (typeof data.fixNote !== 'string' || !data.fixNote.trim())) {
    throw validationError('Resolving requires a fix note');
  }
  if (data.resolvedAt !== undefined) {
    throw validationError('Cannot set resolvedAt directly');
  }
  if (data.timeline !== undefined) {
    throw validationError('Cannot set timeline directly');
  }
  if (data.assignedTo !== undefined) {
    throw validationError('Use the assignment endpoint to set assignedTo');
  }
  return data;
}

export function validateUpdateIncident(data = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw validationError('Request body must be an object');
  }
  if (Object.keys(data).length === 0) {
    throw validationError('At least one field must be provided');
  }

  for (const field of ['title', 'service', 'description']) {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      const limits = { title: 200, service: 100, description: 10000 };
      requireText(data[field], field, limits[field]);
    }
  }
  if (data.severity !== undefined && !SEVERITIES.includes(data.severity)) {
    throw validationError(`severity must be one of: ${SEVERITIES.join(', ')}`);
  }
  if (data.status !== undefined && !STATUSES.includes(data.status)) {
    throw validationError(`status must be one of: ${STATUSES.join(', ')}`);
  }
  if (data.status === 'Resolved' && (typeof data.fixNote !== 'string' || !data.fixNote.trim())) {
    throw validationError('Resolving requires a fix note');
  }
  if (data.fixNote !== undefined && typeof data.fixNote !== 'string') {
    throw validationError('fixNote must be a string');
  }
  if (data.resolvedAt !== undefined) {
    throw validationError('Cannot set resolvedAt directly');
  }
  if (data.timeline !== undefined) {
    throw validationError('Cannot set timeline directly');
  }
  if (data.assignedTo !== undefined) {
    throw validationError('Use the assignment endpoint to change assignedTo');
  }
  return data;
}

export function validateTimelineNote(data = {}) {
  requireText(data.note, 'note', 10000);
  if (data.at !== undefined && Number.isNaN(new Date(data.at).getTime())) {
    throw validationError('at must be a valid date');
  }
  return data;
}

export function validateIncidentAssignment(data = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw validationError('Request body must be an object');
  }
  if (!Object.prototype.hasOwnProperty.call(data, 'assignedTo')) {
    throw validationError('assignedTo is required');
  }
  if (data.assignedTo !== null && (typeof data.assignedTo !== 'string' || !/^[a-f\d]{24}$/i.test(data.assignedTo))) {
    throw validationError('assignedTo must be a user id or null');
  }
  return data;
}

export function validateIncidentFilters(query = {}) {
  if (query.status && !STATUSES.includes(query.status)) {
    throw validationError(`status must be one of: ${STATUSES.join(', ')}`);
  }
  if (query.severity && !SEVERITIES.includes(query.severity)) {
    throw validationError(`severity must be one of: ${SEVERITIES.join(', ')}`);
  }
  if (query.assignedToMe !== undefined && !['true', 'false'].includes(query.assignedToMe)) {
    throw validationError('assignedToMe must be true or false');
  }
  if (query.page !== undefined && (!Number.isInteger(Number(query.page)) || Number(query.page) < 1)) {
    throw validationError('page must be a positive integer');
  }
  if (query.limit !== undefined && (!Number.isInteger(Number(query.limit)) || Number(query.limit) < 1)) {
    throw validationError('limit must be a positive integer');
  }
  if (query.search !== undefined && (typeof query.search !== 'string' || query.search.length > 200)) {
    throw validationError('search must be at most 200 characters');
  }
  return query;
}

function middleware(validate) {
  return (req, res, next) => {
    try {
      validate(req.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const validateCreate = middleware(validateCreateIncident);
export const validateUpdate = middleware(validateUpdateIncident);
export const validateTimeline = middleware(validateTimelineNote);
export const validateAssignment = middleware(validateIncidentAssignment);
export const validateFilters = (req, res, next) => {
  try {
    validateIncidentFilters(req.query);
    next();
  } catch (error) {
    next(error);
  }
};
