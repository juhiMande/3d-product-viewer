import ViewerSetting from '../models/ViewerSetting.js';
import { notFound } from '../utils/httpError.js';

export async function createSettings(req, res) {
  const doc = await ViewerSetting.create(req.body);
  res.status(201).json({ data: doc });
}

export async function listSettings(req, res) {
  const { limit, modelId } = req.validatedQuery;
  const filter = modelId ? { 'model.id': modelId } : {};
  const docs = await ViewerSetting.find(filter).sort({ createdAt: -1 }).limit(limit);
  res.json({ data: docs });
}

export async function getLatestSettings(_req, res) {
  const doc = await ViewerSetting.findOne().sort({ createdAt: -1 });
  if (!doc) throw notFound('No settings saved yet');
  res.json({ data: doc });
}

export async function getSettings(req, res) {
  const doc = await ViewerSetting.findById(req.params.id);
  if (!doc) throw notFound('Settings not found');
  res.json({ data: doc });
}

export async function deleteSettings(req, res) {
  const doc = await ViewerSetting.findByIdAndDelete(req.params.id);
  if (!doc) throw notFound('Settings not found');
  res.status(204).end();
}
