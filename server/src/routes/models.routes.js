import { Router } from 'express';
import { getModel, listModels, uploadModel } from '../controllers/models.controller.js';
import { uploadModel as handleUpload } from '../middleware/upload.js';
import { requireDb } from '../middleware/requireDb.js';

const router = Router();

// check the db first so we never write a file we can't record
router.post('/', requireDb, handleUpload, uploadModel);
router.get('/', requireDb, listModels);
router.get('/:id', requireDb, getModel);

export default router;
