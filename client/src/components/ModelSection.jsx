import { useRef } from 'react';
import { Section } from './ui.jsx';
import { SAMPLE_MODELS } from '../constants.js';

const fmt = new Intl.NumberFormat('en-US');

export default function ModelSection({ model, info, uploadProgress, onFile, onSample }) {
  const inputRef = useRef(null);

  const sourceLabel = {
    sample: 'Sample',
    upload: 'Saved on server',
    local: uploadProgress != null ? 'Uploading…' : 'This tab only',
  }[model.source];

  return (
    <Section title="Model">
      <div className="model-card">
        <div className="model-name" title={model.name}>{model.name}</div>
        <div className={`badge badge-${model.source}`}>{sourceLabel}</div>
        {info && (
          <dl className="model-stats">
            <div><dt>Meshes</dt><dd>{info.meshes}</dd></div>
            <div><dt>Triangles</dt><dd>{fmt.format(info.triangles)}</dd></div>
            <div><dt>Materials</dt><dd>{info.materials}</dd></div>
          </dl>
        )}
        {uploadProgress != null && (
          <div className="progress" aria-label="Upload progress">
            <span style={{ width: `${Math.round(uploadProgress * 100)}%` }} />
          </div>
        )}
      </div>

      <button type="button" className="btn btn-primary btn-block" onClick={() => inputRef.current.click()}>
        Upload .glb / .gltf
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
      <p className="hint">Or drop a file onto the viewer.</p>

      <div className="samples">
        {SAMPLE_MODELS.map((s) => (
          <button
            key={s.url}
            type="button"
            className={`chip ${model.url === s.url ? 'is-active' : ''}`}
            onClick={() => onSample(s)}
          >
            {s.name}
          </button>
        ))}
      </div>
    </Section>
  );
}
