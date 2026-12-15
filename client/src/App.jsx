import { useCallback, useEffect, useRef, useState } from 'react';
import useViewerEngine from './hooks/useViewerEngine.js';
import { api } from './api/client.js';
import { DEFAULT_LOOK, MAX_UPLOAD_MB, SAMPLE_MODELS } from './constants.js';
import Viewport from './components/Viewport.jsx';
import ModelSection from './components/ModelSection.jsx';
import { MaterialSection, SceneSection } from './components/AppearanceSection.jsx';
import HotspotSection from './components/HotspotSection.jsx';
import SavedViewsSection from './components/SavedViewsSection.jsx';

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

export default function App() {
  const [look, setLook] = useState(DEFAULT_LOOK);
  const [model, setModel] = useState({ ...SAMPLE_MODELS[0], id: null, source: 'sample' });
  const [modelInfo, setModelInfo] = useState(null);
  const [loading, setLoading] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);

  const [hotspots, setHotspots] = useState([]);
  const [placing, setPlacing] = useState(false);
  const [pendingPoint, setPendingPoint] = useState(null);

  const [apiOnline, setApiOnline] = useState(false);
  const [storage, setStorage] = useState('disk');
  const [views, setViews] = useState([]);
  const [activeViewId, setActiveViewId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // camera to apply once the next model finishes loading (when opening a saved view)
  const pendingCamera = useRef(null);
  const blobUrl = useRef(null);

  const notify = useCallback((text, tone = 'info') => setToast({ text, tone, key: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const { containerRef, engine } = useViewerEngine({
    onPick: (point) => {
      setPendingPoint(point);
      setPlacing(false);
    },
  });

  /* ---------- keep the engine in sync with React state ---------- */

  useEffect(() => { engine?.setBackground(look.backgroundColor); }, [engine, look.backgroundColor]);
  useEffect(() => { engine?.setWireframe(look.wireframe); }, [engine, look.wireframe]);
  useEffect(() => { engine?.setAutoRotate(look.autoRotate); }, [engine, look.autoRotate]);
  useEffect(() => { engine?.setMaterialColor(look.materialColor); }, [engine, look.materialColor]);
  useEffect(() => { engine?.setFinish(look.finish); }, [engine, look.finish]);
  useEffect(() => { engine?.setHotspots(hotspots); }, [engine, hotspots]);
  useEffect(() => { engine?.setPlacing(placing); }, [engine, placing]);

  useEffect(() => {
    engine?.setEnvironment(look.environment).catch(() => notify('Could not load that environment map', 'error'));
  }, [engine, look.environment, notify]);

  useEffect(() => {
    if (!engine) return;
    let cancelled = false;
    setLoading(0);
    setLoadError(null);

    engine
      .loadModel(model.url, (p) => !cancelled && setLoading(p))
      .then((info) => {
        if (cancelled || !info) return;
        setModelInfo(info);
        if (pendingCamera.current) {
          engine.setCamera(pendingCamera.current);
          pendingCamera.current = null;
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setModelInfo(null);
        setLoadError(
          model.url.endsWith('.gltf') || model.name?.endsWith('.gltf')
            ? 'Could not read this .gltf. If it uses separate .bin or texture files, export it as a .glb instead.'
            : 'Could not load this model. Make sure it is a valid glTF 2.0 file.'
        );
      })
      .finally(() => !cancelled && setLoading(null));

    return () => {
      cancelled = true;
    };
  }, [engine, model.url, model.name]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setPlacing(false);
        setPendingPoint(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ---------- backend ---------- */

  const refreshViews = useCallback(async () => {
    try {
      setViews(await api.listSettings(20));
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [notify]);

  const applyView = useCallback(
    (view) => {
      setLook({
        backgroundColor: view.backgroundColor,
        wireframe: view.wireframe,
        environment: view.environment || 'studio',
        autoRotate: Boolean(view.autoRotate),
        materialColor: view.material?.color || null,
        finish: view.material?.finish || 'original',
      });
      setHotspots((view.hotspots || []).map((h) => ({ ...h, id: newId() })));
      setActiveViewId(view.id);
      setPlacing(false);
      setPendingPoint(null);

      const isSample = SAMPLE_MODELS.some((s) => s.url === view.model.url);
      const next = {
        url: view.model.url,
        name: view.model.name || 'Saved model',
        id: view.model.id || null,
        source: isSample ? 'sample' : 'upload',
      };

      if (next.url === model.url) {
        if (view.camera) engine?.setCamera(view.camera);
      } else {
        pendingCamera.current = view.camera || null;
        setModel(next);
      }
    },
    [engine, model.url]
  );

  useEffect(() => {
    if (!engine) return;
    let alive = true;
    api
      .health()
      .then(async (h) => {
        if (!alive) return;
        const ok = h.db === 'connected';
        setApiOnline(ok);
        setStorage(h.storage || 'disk');
        if (!ok) return;
        await refreshViews();

        // ?view=<id> opens a shared view straight away
        const shared = new URLSearchParams(window.location.search).get('view');
        if (shared) {
          try {
            applyView(await api.getSettings(shared));
          } catch {
            notify('That shared view no longer exists', 'error');
          }
        }
      })
      .catch(() => alive && setApiOnline(false));
    return () => {
      alive = false;
    };
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  /* ---------- handlers ---------- */

  const updateLook = (patch) => setLook((l) => ({ ...l, ...patch }));

  const replaceModel = (next) => {
    if (blobUrl.current && blobUrl.current !== next.url) {
      URL.revokeObjectURL(blobUrl.current);
      blobUrl.current = null;
    }
    setHotspots([]);
    setPendingPoint(null);
    setActiveViewId(null);
    setModel(next);
  };

  const handleFile = async (file) => {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['glb', 'gltf'].includes(ext)) return notify('Only .glb and .gltf files are supported', 'error');
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return notify(`File is larger than ${MAX_UPLOAD_MB} MB`, 'error');

    // Show it straight away from memory; the upload runs in the background.
    const localUrl = URL.createObjectURL(file);
    replaceModel({ url: localUrl, name: file.name, id: null, source: 'local' });
    blobUrl.current = localUrl;

    if (!apiOnline) {
      notify('API is offline, so the model is only loaded in this tab', 'warn');
      return;
    }

    setUploadProgress(0);
    try {
      const uploaded =
        storage === 'blob'
          ? await api.uploadModelToBlob(file, setUploadProgress)
          : await api.uploadModel(file, setUploadProgress);
      // keep displaying the blob (no reload), but remember the server copy for saving
      setModel((m) => (m.url === localUrl ? { ...m, id: uploaded.id, remoteUrl: uploaded.url, source: 'upload' } : m));
      notify('Model uploaded');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploadProgress(null);
    }
  };

  const handleSave = async (name) => {
    if (!engine) return false;
    if (model.source === 'local') {
      notify(uploadProgress != null ? 'Wait for the upload to finish' : 'This model was never uploaded, so the view cannot be saved', 'warn');
      return false;
    }

    setSaving(true);
    try {
      const saved = await api.saveSettings({
        name: name || `${model.name} view`,
        model: { id: model.id, url: model.remoteUrl || model.url, name: model.name },
        backgroundColor: look.backgroundColor,
        wireframe: look.wireframe,
        environment: look.environment,
        autoRotate: look.autoRotate,
        material: { color: look.materialColor, finish: look.finish },
        camera: engine.getCamera(),
        hotspots: hotspots.map(({ label, note, position }) => ({ label, note, position })),
      });
      setViews((v) => [saved, ...v]);
      setActiveViewId(saved.id);
      notify('View saved');
      return true;
    } catch (err) {
      notify(err.details?.[0] ? `${err.details[0].field}: ${err.details[0].message}` : err.message, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (view) => {
    try {
      await api.deleteSettings(view.id);
      setViews((v) => v.filter((x) => x.id !== view.id));
      if (activeViewId === view.id) setActiveViewId(null);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCopyLink = async (view) => {
    const url = `${window.location.origin}${window.location.pathname}?view=${view.id}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied');
    } catch {
      notify(url);
    }
  };

  const handleScreenshot = () => {
    if (!engine) return;
    const a = document.createElement('a');
    a.href = engine.screenshot();
    a.download = `${model.name.replace(/\.(glb|gltf)$/i, '').replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" />
          <div>
            <h1>Product Viewer</h1>
            <p>GLB / glTF inspector</p>
          </div>
        </div>

        <div className="sidebar-scroll">
          <ModelSection
            model={model}
            info={modelInfo}
            uploadProgress={uploadProgress}
            onFile={handleFile}
            onSample={(s) => replaceModel({ ...s, id: null, source: 'sample' })}
          />
          <SceneSection look={look} onChange={updateLook} />
          <MaterialSection look={look} onChange={updateLook} />
          <HotspotSection
            hotspots={hotspots}
            placing={placing}
            pending={pendingPoint}
            onTogglePlacing={() => setPlacing((p) => !p)}
            onCancel={() => setPendingPoint(null)}
            onAdd={({ label, note }) => {
              setHotspots((list) => [...list, { id: newId(), label, note, position: pendingPoint }]);
              setPendingPoint(null);
            }}
            onRemove={(id) => setHotspots((list) => list.filter((h) => h.id !== id))}
            onFocus={(id) => engine?.openHotspot(id)}
          />
          <SavedViewsSection
            views={views}
            apiOnline={apiOnline}
            saving={saving}
            activeId={activeViewId}
            onSave={handleSave}
            onLoad={applyView}
            onDelete={handleDelete}
            onCopyLink={handleCopyLink}
          />
        </div>

        <footer className="sidebar-foot">
          <span className={`dot ${apiOnline ? 'dot-on' : 'dot-off'}`} />
          {apiOnline ? 'API connected' : 'API offline'}
        </footer>
      </aside>

      <Viewport
        containerRef={containerRef}
        loading={loading}
        error={loadError}
        placing={placing}
        onDropFile={handleFile}
        onResetCamera={() => engine?.resetCamera()}
        onScreenshot={handleScreenshot}
      />

      {toast && (
        <div key={toast.key} className={`toast toast-${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}
