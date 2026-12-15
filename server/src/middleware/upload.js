import crypto from 'node:crypto';
import fs from 'node:fs';
import multer from 'multer';
import env from '../config/env.js';
import { badRequest } from '../utils/httpError.js';
import { extOf, isAllowedName } from '../utils/modelFile.js';

// Disk mode streams straight to /uploads. Blob mode keeps the file in memory
// and the controller pushes it to Vercel Blob (Vercel caps bodies at 4.5 MB anyway).
let storage;
if (env.storage === 'disk') {
  fs.mkdirSync(env.uploadDir, { recursive: true });
  storage = multer.diskStorage({
    destination: env.uploadDir,
    filename(_req, file, cb) {
      cb(null, `${crypto.randomUUID()}${extOf(file.originalname)}`);
    },
  });
} else {
  storage = multer.memoryStorage();
}

const multerUpload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter(_req, file, cb) {
    if (!isAllowedName(file.originalname)) {
      return cb(badRequest('Only .glb and .gltf files are allowed'));
    }
    cb(null, true);
  },
}).single('model');

// Wraps multer so its errors come out in the same shape as the rest of the API.
export function uploadModel(req, res, next) {
  multerUpload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(badRequest(`File is too large. Max size is ${env.maxUploadBytes / 1024 / 1024} MB`));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(badRequest('Send the file in a form field called "model"'));
      }
      return next(badRequest(err.message));
    }
    next(err);
  });
}
