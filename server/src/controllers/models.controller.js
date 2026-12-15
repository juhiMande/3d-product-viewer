import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { put, del } from '@vercel/blob';
import { handleUpload } from '@vercel/blob/client';
import Model3D from '../models/Model3D.js';
import env from '../config/env.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { CONTENT_TYPES, extOf, isAllowedName, sniffModelBuffer, sniffModelFile } from '../utils/modelFile.js';

function baseUrl(req) {
  return env.publicBaseUrl || `${req.protocol}://${req.get('host')}`;
}

// POST /api/models  (multipart, field "model")
export async function uploadModel(req, res) {
  if (!req.file) throw badRequest('No file received. Send it as multipart/form-data in a field called "model"');

  const ext = extOf(req.file.originalname);
  const record = {
    originalName: req.file.originalname,
    format: ext.slice(1),
    size: req.file.size,
  };

  if (env.storage === 'blob') {
    const check = sniffModelBuffer(req.file.buffer, ext);
    if (!check.ok) throw badRequest(check.reason);

    const blob = await put(`models/${crypto.randomUUID()}${ext}`, req.file.buffer, {
      access: 'public',
      contentType: CONTENT_TYPES[ext],
    });
    const doc = await Model3D.create({ ...record, fileName: blob.pathname, storage: 'blob', url: blob.url });
    return res.status(201).json({ data: doc.toDTO(baseUrl(req)) });
  }

  const check = await sniffModelFile(req.file.path, ext);
  if (!check.ok) {
    await fs.rm(req.file.path, { force: true });
    throw badRequest(check.reason);
  }

  let doc;
  try {
    doc = await Model3D.create({ ...record, fileName: req.file.filename, storage: 'disk' });
  } catch (err) {
    // don't leave orphan files behind if the insert fails
    await fs.rm(req.file.path, { force: true });
    throw err;
  }

  res.status(201).json({ data: doc.toDTO(baseUrl(req)) });
}

/*
 * Large files on Vercel: the browser uploads straight to Vercel Blob
 * (no 4.5 MB function limit) in two steps:
 *   1. POST /api/models/blob-token   -> short-lived upload token
 *   2. POST /api/models/register     -> server checks the file and saves the record
 */
export async function blobToken(req, res) {
  const result = await handleUpload({
    body: req.body,
    request: req,
    onBeforeGenerateToken: async (pathname) => {
      if (!isAllowedName(pathname)) throw badRequest('Only .glb and .gltf files are allowed');
      return {
        maximumSizeInBytes: env.maxUploadBytes,
        addRandomSuffix: true,
      };
    },
  });
  res.json(result);
}

export async function registerBlobModel(req, res) {
  const { url, originalName } = req.body;
  const parsed = new URL(url);
  const ext = extOf(parsed.pathname);

  // only accept files that really sit in our Blob store
  if (!parsed.hostname.endsWith('.public.blob.vercel-storage.com')) {
    throw badRequest('url must point to Vercel Blob storage');
  }
  if (!isAllowedName(parsed.pathname)) throw badRequest('Only .glb and .gltf files are allowed');

  const head = await fetch(url, ext === '.glb' ? { headers: { Range: 'bytes=0-11' } } : undefined);
  if (!head.ok) throw badRequest('Uploaded file could not be read back from storage');
  const buf = Buffer.from(await head.arrayBuffer());

  const check = sniffModelBuffer(buf, ext);
  if (!check.ok) {
    await del(url).catch(() => {});
    throw badRequest(check.reason);
  }

  // Range responses only report the slice length, so ask for the real size
  const meta = await fetch(url, { method: 'HEAD' });
  const size = Number(meta.headers.get('content-length')) || buf.length;

  const doc = await Model3D.create({
    originalName,
    fileName: decodeURIComponent(parsed.pathname.slice(1)),
    format: ext.slice(1),
    size,
    storage: 'blob',
    url,
  });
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
