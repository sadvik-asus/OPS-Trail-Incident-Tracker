import { Router } from 'express';
import {
  addNote,
  create,
  getAll,
  getById,
  getStats,
  remove,
  update,
} from '../controllers/incidentController.js';
import {
  validateCreate,
  validateFilters,
  validateTimeline,
  validateUpdate,
} from '../validators/incidentValidator.js';

const router = Router();

router.get('/stats', getStats);
router.get('/', validateFilters, getAll);
router.post('/', validateCreate, create);
router.get('/:id', getById);
router.put('/:id', validateUpdate, update);
router.patch('/:id', validateUpdate, update);
router.post('/:id/timeline', validateTimeline, addNote);
router.delete('/:id', remove);

export default router;
