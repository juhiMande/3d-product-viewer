import { Router } from 'express';
import { z } from 'zod';
import {
  blobToken,
  getModel,
  listModels,
  registerBlobModel,
  uploadModel,
} from '../controllers/models.controller.js';
import { uploadModel as handleUpload } from '../middleware/upload.js';
import { requireDb } from '../middleware/requireDb.js';
import { validate } from '../middleware/validate.js';
import env from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const router = Router();

const requireBlob = (_req, _res, next) =>
  next(env.storage === 'blob' ? undefined : new HttpError(404, 'Blob uploads are not enabled on this server'));

const registerSchema = z.object({
  url: z.string().url(),
  originalName: z.string().trim().min(1).max(200),
});

// check the db first so we never write a file we can't record
router.post('/', requireDb, handleUpload, uploadModel);
router.post('/blob-token', requireBlob, blobToken);
router.post('/register', requireBlob, validate(registerSchema), requireDb, registerBlobModel);
router.get('/', requireDb, listModels);
router.get('/:id', requireDb, getModel);

export default router;
