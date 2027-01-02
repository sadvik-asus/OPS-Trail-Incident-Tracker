import { Router } from 'express';
import {
  assign,
  addNote,
  create,
  exportAll,
  getAll,
  getById,
  getStats,
  remove,
  update,
} from '../controllers/incidentController.js';
import {
  validateAssignment,
  validateCreate,
  validateFilters,
  validateTimeline,
  validateUpdate,
} from '../validators/incidentValidator.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/stats', getStats);
router.get('/export.csv', validateFilters, exportAll);
router.get('/', validateFilters, getAll);
router.post('/', validateCreate, create);
router.get('/:id', getById);
router.put('/:id', validateUpdate, update);
router.patch('/:id', validateUpdate, update);
router.patch('/:id/assignment', validateAssignment, assign);
router.post('/:id/timeline', validateTimeline, addNote);
router.delete('/:id', requireRole('admin'), remove);

export default router;
