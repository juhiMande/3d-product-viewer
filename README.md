# 3D Product Viewer

A small MERN app for looking at GLB / glTF product models in the browser. You can upload a model, orbit around it, change the background, switch to wireframe, try different lighting and material finishes, pin hotspots on the model and save the whole setup as a "view" in MongoDB.

- **Client:** React 19 + Vite, Three.js (no wrapper library)
- **Server:** Node 20+, Express 5, Mongoose, Multer, Zod
- **Database:** MongoDB (local or Atlas)

Live demo: `<add Vercel link>`
API: `<add Render link>`

![Architecture](docs/architecture.png)

## Features

Required
- Load GLB/glTF with Three.js `GLTFLoader` (Draco and Meshopt compressed files work too)
- Rotate / zoom / pan with `OrbitControls` (damped)
- Ambient + directional light, with a soft shadow on an invisible floor
- Upload a local `.glb` / `.gltf` (button or drag and drop)
- Background colour picker (presets + any colour)
- Wireframe toggle
- API to upload models, save viewer settings and fetch them back

Extras
- HDRI lighting: studio (RoomEnvironment), sunset and street HDRIs, or off
- Material tint and finish presets (matte, gloss, metal)
- Hotspots: click on the model to drop a numbered marker with a label and a note. Markers fade when they are behind the model
- Saved views keep model, colours, lighting, material, camera angle and hotspots. Each one has a share link (`?view=<id>`)
- Model stats (meshes, triangles, materials), upload progress bar, screenshot to PNG, auto rotate

## Running it locally

You need **Node.js 20 or newer** and **MongoDB**. For MongoDB either install Community Server locally, run it in Docker, or use a free Atlas cluster.

```bash
# MongoDB in Docker (skip if you already have one running)
docker run -d --name mongo -p 27017:27017 mongo:7
```

### 1. API

```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev
```

It starts on http://localhost:5000. Check http://localhost:5000/api/health, it should say `"db":"connected"`.

If you use Atlas, put the connection string in `MONGO_URI` inside `server/.env`.

### 2. Client

In a second terminal:

```bash
cd client
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. The sample chair loads straight away. The dot at the bottom of the sidebar shows if the API is reachable.

### Tests

```bash
cd server
npm test
```

The tests stub out the Mongoose calls, so they run without a database. They cover upload validation (extension, fake GLB header, `.gltf` with external buffers), settings validation and error responses.

## API

All responses are JSON. Success: `{ "data": ... }`. Error: `{ "error": { "message", "details?" } }`.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Server and DB status |
| POST | `/api/models` | Upload a model. `multipart/form-data`, field name `model`. Returns `201` with the file URL |
| GET | `/api/models` | Last 50 uploaded models |
| GET | `/api/models/:id` | One model |
| POST | `/api/settings` | Save viewer settings |
| GET | `/api/settings?limit=20&modelId=` | Saved settings, newest first |
| GET | `/api/settings/latest` | Most recent one |
| GET | `/api/settings/:id` | One saved view |
| DELETE | `/api/settings/:id` | Delete a saved view |

Upload example:

```bash
curl -F "model=@client/public/models/sheen-chair.glb" http://localhost:5000/api/models
```

```json
{
  "data": {
    "id": "675d8e1f2c4b9a0012ab34cd",
    "originalName": "sheen-chair.glb",
    "fileName": "0b6c1a52-1f0e-4a43-9d1e-2a0d5b5d7c11.glb",
    "format": "glb",
    "size": 4125648,
    "url": "http://localhost:5000/uploads/0b6c1a52-1f0e-4a43-9d1e-2a0d5b5d7c11.glb",
    "createdAt": "2026-12-14T10:21:43.112Z"
  }
}
```

Save settings example (only `model.url`, `backgroundColor` and `wireframe` are required):

```bash
curl -X POST http://localhost:5000/api/settings \
  -H "Content-Type: application/json" \
  -d '{"model":{"url":"/models/sheen-chair.glb","name":"Sheen Chair"},"backgroundColor":"#2b2d31","wireframe":true}'
```

The saved document gets `createdAt` / `updatedAt` timestamps from Mongoose.

## Project structure

```
├── client/
│   ├── public/
│   │   ├── models/          sample GLB files + credits
│   │   └── hdri/            two 1k HDR environment maps
│   └── src/
│       ├── three/ViewerEngine.js   all Three.js code (scene, loader, lights, hotspots)
│       ├── hooks/useViewerEngine.js   mounts / disposes the engine
│       ├── components/      sidebar sections, viewport overlay, form controls
│       ├── api/client.js    fetch + XHR upload with progress
│       ├── constants.js
│       ├── App.jsx          app state, wires UI to engine and API
│       └── styles.css
├── server/
│   ├── src/
│   │   ├── config/          env + MongoDB connection
│   │   ├── models/          Model3D, ViewerSetting (Mongoose)
│   │   ├── validators/      Zod schemas
│   │   ├── middleware/      upload (multer), validate, requireDb, errors
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── utils/           HttpError, GLB/glTF file checks
│   │   ├── app.js           express app (exported for tests)
│   │   └── index.js         connects to DB and starts listening
│   ├── test/
│   └── uploads/             uploaded files end up here
├── docs/                    technical document + architecture diagram
└── render.yaml              Render blueprint for the API
```

## Deployment

**1. MongoDB Atlas**
Create a free M0 cluster, add a database user, and under Network Access allow `0.0.0.0/0` (Render does not have fixed outbound IPs on the free plan). Copy the connection string.

**2. API on Render**
New > Web Service > connect the repo (or use New > Blueprint, it picks up `render.yaml`).
- Root directory: `server`
- Build command: `npm ci`
- Start command: `npm start`
- Environment variables:
  - `MONGO_URI` = Atlas connection string
  - `CLIENT_ORIGIN` = your Vercel URL, e.g. `https://product-viewer.vercel.app`
  - `PUBLIC_BASE_URL` = the Render URL, e.g. `https://product-viewer-api.onrender.com`

Note: the free Render plan has no persistent disk, so uploaded files are wiped when the service restarts or redeploys (the MongoDB records stay). For a demo that is fine. For anything longer, attach a Render disk at `server/uploads` (paid plan) or move storage to S3, which only means swapping the multer storage engine.

**3. Client on Vercel**
New Project > import the repo.
- Root directory: `client`
- Framework preset: Vite (build `npm run build`, output `dist`)
- Environment variable: `VITE_API_URL` = the Render URL

After the first deploy, put the final Vercel URL into `CLIENT_ORIGIN` on Render and redeploy the API so CORS allows it.

Netlify works the same way: base directory `client`, build `npm run build`, publish `client/dist`, same env variable.

## Known limits

- A `.gltf` that points to separate `.bin` or texture files can't be uploaded as one file. The API detects this and asks for a `.glb` instead.
- The free Render instance sleeps after 15 minutes idle, so the first request after that takes ~30 seconds.
- No authentication. Saved views are global, which is fine for a demo but would need users/ownership in a real product.

## Credits

Sample models from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) repo, HDRIs from Poly Haven. Details in `client/public/models/CREDITS.md`.
