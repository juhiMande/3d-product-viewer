// Runs without a real MongoDB: the connection state and model calls are stubbed,
// so these cover routing, validation, upload checks and response shapes.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'viewer-uploads-'));
process.env.PUBLIC_BASE_URL = 'http://api.test';

const { default: request } = await import('supertest');
const { default: mongoose } = await import('mongoose');
const { createApp } = await import('../src/app.js');
const { default: Model3D } = await import('../src/models/Model3D.js');
const { default: ViewerSetting } = await import('../src/models/ViewerSetting.js');

const app = createApp();

function fakeGlb() {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' } }).padEnd(28, ' '));
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + json.length, 8);
  const chunk = Buffer.alloc(8);
  chunk.writeUInt32LE(json.length, 0);
  chunk.write('JSON', 4, 'ascii');
  return Buffer.concat([header, chunk, json]);
}

const validSettings = {
  name: 'Front view',
  model: { url: '/models/sheen-chair.glb', name: 'Sheen chair' },
  backgroundColor: '#1d1f21',
  wireframe: true,
  environment: 'studio',
  camera: { position: { x: 1, y: 2, z: 3 }, target: { x: 0, y: 0.5, z: 0 } },
  hotspots: [{ label: 'Cushion', position: { x: 0, y: 0.4, z: 0.1 } }],
};

describe('with database "connected"', () => {
  const restore = [];
  const saved = [];

  before(() => {
    Object.defineProperty(mongoose.connection, 'readyState', { get: () => 1, configurable: true });

    const stub = (obj, key, fn) => {
      const orig = obj[key];
      obj[key] = fn;
      restore.push(() => (obj[key] = orig));
    };

    stub(Model3D, 'create', async (data) => {
      const doc = new Model3D(data);
      doc.createdAt = new Date();
      return doc;
    });
    stub(ViewerSetting, 'create', async (data) => {
      const doc = new ViewerSetting(data);
      await doc.validate();
      doc.createdAt = new Date();
      saved.push(doc);
      return doc;
    });
    stub(ViewerSetting, 'find', () => ({
      sort: () => ({ limit: async (n) => saved.slice(0, n) }),
    }));
  });

  after(() => {
    restore.forEach((fn) => fn());
    delete mongoose.connection.readyState;
    fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
  });

  it('GET /api/health', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.status, 'ok');
  });

  it('uploads a .glb and returns a public url', async () => {
    const res = await request(app)
      .post('/api/models')
      .attach('model', fakeGlb(), 'chair.glb')
      .expect(201);

    const { data } = res.body;
    assert.equal(data.originalName, 'chair.glb');
    assert.equal(data.format, 'glb');
    assert.match(data.url, /^http:\/\/api\.test\/uploads\/[0-9a-f-]+\.glb$/);
    assert.ok(fs.existsSync(path.join(process.env.UPLOAD_DIR, data.fileName)));

    // and the file is actually served back
    const file = await request(app).get(`/uploads/${data.fileName}`).expect(200);
    assert.equal(file.headers['content-type'], 'model/gltf-binary');
  });

  it('rejects files with the wrong extension', async () => {
    const res = await request(app)
      .post('/api/models')
      .attach('model', Buffer.from('hello'), 'notes.txt')
      .expect(400);
    assert.match(res.body.error.message, /\.glb and \.gltf/);
  });

  it('rejects a renamed file that is not really a GLB', async () => {
    const before = fs.readdirSync(process.env.UPLOAD_DIR).length;
    const res = await request(app)
      .post('/api/models')
      .attach('model', Buffer.from('definitely not a model file'), 'fake.glb')
      .expect(400);
    assert.match(res.body.error.message, /not a valid GLB/);
    assert.equal(fs.readdirSync(process.env.UPLOAD_DIR).length, before, 'bad file should be deleted');
  });

  it('rejects a .gltf with external buffers', async () => {
    const gltf = { asset: { version: '2.0' }, buffers: [{ uri: 'scene.bin', byteLength: 10 }] };
    const res = await request(app)
      .post('/api/models')
      .attach('model', Buffer.from(JSON.stringify(gltf)), 'scene.gltf')
      .expect(400);
    assert.match(res.body.error.message, /external files/);
  });

  it('returns 400 when no file is sent', async () => {
    await request(app).post('/api/models').expect(400);
  });

  it('saves viewer settings with timestamps', async () => {
    const res = await request(app).post('/api/settings').send(validSettings).expect(201);
    const { data } = res.body;
    assert.ok(data.id);
    assert.equal(data.backgroundColor, '#1d1f21');
    assert.equal(data.wireframe, true);
    assert.ok(data.createdAt);
    assert.equal(data.hotspots.length, 1);
  });

  it('validates the settings body', async () => {
    const res = await request(app)
      .post('/api/settings')
      .send({ ...validSettings, backgroundColor: 'blue', wireframe: 'yes' })
      .expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('backgroundColor'));
    assert.ok(fields.includes('wireframe'));
  });

  it('lists saved settings', async () => {
    const res = await request(app).get('/api/settings?limit=5').expect(200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length >= 1);
  });

  it('rejects a bad limit', async () => {
    await request(app).get('/api/settings?limit=1000').expect(400);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    assert.ok(res.body.error.message);
  });
});

describe('blob routes in disk mode', () => {
  it('are switched off', async () => {
    await request(app).post('/api/models/blob-token').send({}).expect(404);
  });
});

describe('with database down', () => {
  it('fails fast with 503 instead of hanging', async () => {
    const res = await request(app).get('/api/settings').expect(503);
    assert.match(res.body.error.message, /Database/);
  });
});
