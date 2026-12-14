import { useState } from 'react';

export default function Viewport({ containerRef, loading, error, placing, onDropFile, onResetCamera, onScreenshot }) {
  const [dragging, setDragging] = useState(false);

  return (
    <main
      className="viewport"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
    >
      <div ref={containerRef} className="canvas-host" />

      <div className="toolbar">
        <button type="button" className="tool" onClick={onResetCamera} title="Reset camera">
          Reset view
        </button>
        <button type="button" className="tool" onClick={onScreenshot} title="Download a PNG of the current view">
          Screenshot
        </button>
      </div>

      <p className="controls-hint">
        Drag to rotate · Scroll to zoom · Right-drag or Shift+drag to pan
      </p>

      {placing && <div className="placing-banner">Click anywhere on the model to drop a hotspot</div>}

      {loading != null && (
        <div className="loader">
          <div className="loader-bar">
            <span style={{ width: `${Math.max(4, Math.round(loading * 100))}%` }} />
          </div>
          <span>Loading model {loading > 0 ? `${Math.round(loading * 100)}%` : ''}</span>
        </div>
      )}

      {error && <div className="viewport-error">{error}</div>}

      {dragging && (
        <div className="dropzone">
          <div>Drop your .glb or .gltf file</div>
        </div>
      )}
    </main>
  );
}
