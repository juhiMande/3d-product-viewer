import { Router } from 'express';
import {
  createSettings,
  deleteSettings,
  getLatestSettings,
  getSettings,
  listSettings,
} from '../controllers/settings.controller.js';
import { validate } from '../middleware/validate.js';
import { requireDb } from '../middleware/requireDb.js';
import { createSettingsSchema, listSettingsQuery } from '../validators/settings.schema.js';

const router = Router();

router.post('/', validate(createSettingsSchema), requireDb, createSettings);
router.get('/', validate(listSettingsQuery, 'query'), requireDb, listSettings);
router.get('/latest', requireDb, getLatestSettings);
router.get('/:id', requireDb, getSettings);
router.delete('/:id', requireDb, deleteSettings);

export default router;
