import fs from 'node:fs/promises';
import Model3D from '../models/Model3D.js';
import env from '../config/env.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { extOf, sniffModelFile } from '../utils/modelFile.js';

function baseUrl(req) {
  return env.publicBaseUrl || `${req.protocol}://${req.get('host')}`;
}

export async function uploadModel(req, res) {
  if (!req.file) throw badRequest('No file received. Send it as multipart/form-data in a field called "model"');

  const ext = extOf(req.file.originalname);
  const check = await sniffModelFile(req.file.path, ext);
  if (!check.ok) {
    await fs.rm(req.file.path, { force: true });
    throw badRequest(check.reason);
  }

  let doc;
  try {
    doc = await Model3D.create({
      originalName: req.file.originalname,
      fileName: req.file.filename,
      format: ext.slice(1),
      size: req.file.size,
    });
  } catch (err) {
    // don't leave orphan files behind if the insert fails
    await fs.rm(req.file.path, { force: true });
    throw err;
  }

  res.status(201).json({ data: doc.toDTO(baseUrl(req)) });
}

export async function listModels(req, res) {
  const docs = await Model3D.find().sort({ createdAt: -1 }).limit(50);
  res.json({ data: docs.map((d) => d.toDTO(baseUrl(req))) });
}

export async function getModel(req, res) {
  const doc = await Model3D.findById(req.params.id);
  if (!doc) throw notFound('Model not found');
  res.json({ data: doc.toDTO(baseUrl(req)) });
}
