---
title: 3D Product Viewer - Technical Document
author: Juhi Manjre
---

# 3D Product Viewer — Technical Document

**Author:** Juhi Manjre  ·  **Stack:** MongoDB, Express, React, Node.js, Three.js
**Repo:** `<GitHub link>`  ·  **Demo:** `<Vercel link>`  ·  **API:** `<Render link>`

## 1. Overview

The app lets a user load a GLB/glTF model, inspect it with orbit controls, and change how it is presented: background colour, wireframe, HDRI lighting, material tint and finish, and hotspot annotations. A full presentation can be saved to MongoDB as a "view" and loaded again later or opened through a share link. Uploaded models are stored on the server and served back by URL.

## 2. Architecture

![Architecture](architecture.png)

The client is a single page React app. All Three.js code sits in one class, `ViewerEngine`, which owns the renderer, scene, camera, controls, loaders and the render loop. React never touches Three.js objects directly. It keeps the UI state (`look`, `model`, `hotspots`) and calls small setters on the engine from `useEffect` hooks, for example `engine.setWireframe(true)`. The engine reports back through two callbacks: a picked point when placing a hotspot, and hotspot open/close.

The API is a standard Express app split into routes, controllers, middleware and Mongoose models. Files go to disk under `/uploads` and are served as static files. MongoDB only stores metadata (`Model3D`) and saved views (`ViewerSetting`).

## 3. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React 19 + Vite 7 | Fast dev server, simple static build for Vercel |
| 3D | Three.js r180 (plain) | Full control over loading, materials and disposal; shows the Three.js side clearly |
| Loaders | GLTFLoader + DRACOLoader + MeshoptDecoder, HDRLoader | Compressed models from common exporters load without changes |
| API | Express 5 | Async errors reach the error handler without wrappers |
| Validation | Zod | One schema gives validation, defaults and readable error details |
| Uploads | Multer 2 (disk storage) | Streams to disk, size and file filter built in |
| DB | MongoDB + Mongoose 8 | Settings are nested documents (camera, material, hotspots), a good fit for a document store |
| Hosting | Vercel (client), Render (API), Atlas (DB) | Free tiers, deploy from GitHub |

## 4. Important decisions

**Three.js without react-three-fiber.** R3F is great for scene-heavy apps, but here there is one model and a fixed set of controls. A plain class keeps the render loop out of React's render cycle, makes disposal explicit (geometries, materials, textures, PMREM targets) and is easy to read on its own.

**Model normalisation.** Every model is scaled so its largest side is 2 units, centred on X/Z and placed on the floor. Light, shadow camera, camera distance and zoom limits can then be fixed values, and a 2 mm part and a 20 m part behave the same. It also means hotspot positions are stable for a given file, so they can be saved as plain world coordinates.

**Materials are cloned on load.** glTF files often share one material between meshes. The engine clones each material and stores the original colour, roughness and metalness in `userData`, so tint and finish can be applied and reset without reloading the file.

**Instant preview, background upload.** When a user picks a file it is shown at once from a blob URL, and the upload to the API runs in parallel with a progress bar. When the upload finishes the app stores the server URL for saving, without reloading the model. If the API is down the model still works in that tab, and the UI explains why saving is disabled.

**Upload validation in three steps.** Multer checks the extension and size (browsers send unreliable MIME types for 3D files). After the file is written the server reads the first bytes: a GLB must start with `glTF` and version 2, a `.gltf` must be valid JSON with `asset.version`. A `.gltf` that references external `.bin` or image files is rejected with a clear message, because a single file upload cannot carry them. Invalid files are deleted straight away. Files get a random UUID name, so user input never becomes a path.

**Fail fast without a database.** A `requireDb` middleware returns 503 if Mongo is not connected, instead of letting Mongoose buffer the query until it times out. It runs before Multer on the upload route so no file is written that can't be recorded.

**Consistent API responses.** Success is `{ data }`, errors are `{ error: { message, details } }`. Zod, Mongoose cast/validation errors, bad JSON and Multer limits are all converted into this shape with the right status code.

**Hotspots.** Rendered with `CSS2DRenderer`, so labels are real HTML (text stays sharp and the content is set with `textContent`, no HTML injection). Placement uses a raycast, with a click-vs-drag check so orbiting never drops a marker. Occlusion is checked by casting a ray from the camera to each hotspot, throttled to camera changes and ~7 times a second.

## 5. Data model

**Model3D:** `originalName`, `fileName` (UUID), `format` (glb/gltf), `size`, timestamps. The public URL is built when responding, from `PUBLIC_BASE_URL`, so a domain change doesn't break stored records.

**ViewerSetting:** `name`, `model { id, url, name }`, `backgroundColor`, `wireframe`, `environment`, `autoRotate`, `material { color, finish }`, `camera { position, target }`, `hotspots [ { label, note, position } ]`, plus `createdAt` / `updatedAt`. Indexed on `createdAt` and on `model.id + createdAt` for the list query.

## 6. Folder structure

```
client/
  public/models, public/hdri     sample GLBs and HDR maps
  src/three/ViewerEngine.js      all Three.js logic
  src/hooks/useViewerEngine.js   creates / disposes the engine
  src/components/                Viewport, ModelSection, AppearanceSection,
                                 HotspotSection, SavedViewsSection, ui.jsx
  src/api/client.js              REST calls, XHR upload with progress
  src/App.jsx                    state + wiring
server/
  src/config        env, db
  src/models        Model3D, ViewerSetting
  src/validators    Zod schemas
  src/middleware    upload, validate, requireDb, errorHandler
  src/controllers   models, settings
  src/routes        /api/models, /api/settings
  src/utils         HttpError, GLB/glTF sniffing
  src/app.js        express app (used by tests)
  src/index.js      DB connect + listen
  test/             node:test + supertest
docs/               this document, architecture diagram
render.yaml         Render blueprint
```

## 7. API summary

| Method | Endpoint | Notes |
| --- | --- | --- |
| POST | `/api/models` | multipart field `model`, returns `{ id, url, ... }` (201) |
| GET | `/api/models`, `/api/models/:id` | list / single |
| POST | `/api/settings` | save view, Zod validated (201) |
| GET | `/api/settings?limit&modelId` | newest first |
| GET | `/api/settings/latest`, `/api/settings/:id` | single view |
| DELETE | `/api/settings/:id` | 204 |
| GET | `/api/health` | `{ status, db, uptime }` |

## 8. Running and deployment

**Local:** start MongoDB, then `cd server && cp .env.example .env && npm install && npm run dev`, and in a second terminal `cd client && cp .env.example .env && npm install && npm run dev`. Open http://localhost:5173. Tests: `cd server && npm test`.

**Production:**

1. MongoDB Atlas: free M0 cluster, database user, network access `0.0.0.0/0`.
2. Render: web service with root `server`, build `npm ci`, start `npm start`. Env: `MONGO_URI`, `CLIENT_ORIGIN` (Vercel URL), `PUBLIC_BASE_URL` (Render URL). `render.yaml` can be used as a blueprint.
3. Vercel: import repo, root `client`, preset Vite, env `VITE_API_URL` = Render URL.
4. Put the final Vercel URL into `CLIENT_ORIGIN` and redeploy the API.

The free Render plan has an ephemeral disk, so uploaded files disappear on restart. The fix is a Render disk mounted at `server/uploads`, or S3 storage via `multer-s3`; only the storage engine in `middleware/upload.js` changes.

## 9. What I would add next

S3 storage with signed upload URLs, user accounts so views belong to someone, thumbnails generated on save, KTX2 texture support, and a small model-optimisation step (gltf-transform) on upload.
