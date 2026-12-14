import { useEffect, useRef, useState } from 'react';
import { Section } from './ui.jsx';

export default function HotspotSection({ hotspots, placing, pending, onTogglePlacing, onAdd, onCancel, onRemove, onFocus }) {
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const labelRef = useRef(null);

  useEffect(() => {
    if (pending) {
      setLabel('');
      setNote('');
      labelRef.current?.focus();
    }
  }, [pending]);

  const submit = (e) => {
    e.preventDefault();
    if (!label.trim()) return;
    onAdd({ label: label.trim(), note: note.trim() });
  };

  return (
    <Section
      title="Hotspots"
      aside={<span className="count">{hotspots.length}</span>}
    >
      {pending ? (
        <form className="hotspot-form" onSubmit={submit}>
          <input
            ref={labelRef}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label, e.g. Stitched seam"
            maxLength={80}
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Short note (optional)"
            rows={2}
            maxLength={280}
          />
          <div className="btn-row">
            <button type="button" className="btn" onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!label.trim()}>Add</button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className={`btn btn-block ${placing ? 'btn-active' : ''}`}
          onClick={onTogglePlacing}
        >
          {placing ? 'Click on the model… (Esc to stop)' : '+ Add hotspot'}
        </button>
      )}

      {hotspots.length > 0 && (
        <ol className="hotspot-list">
          {hotspots.map((h, i) => (
            <li key={h.id}>
              <button type="button" className="hotspot-item" onClick={() => onFocus(h.id)}>
                <span className="num">{i + 1}</span>
                <span className="text">{h.label}</span>
              </button>
              <button type="button" className="icon-btn" aria-label={`Remove ${h.label}`} onClick={() => onRemove(h.id)}>
                ×
              </button>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
