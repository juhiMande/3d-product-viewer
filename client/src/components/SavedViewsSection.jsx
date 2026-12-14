import { useState } from 'react';
import { Section } from './ui.jsx';

const timeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function SavedViewsSection({ views, apiOnline, saving, activeId, onSave, onLoad, onDelete, onCopyLink }) {
  const [name, setName] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const ok = await onSave(name.trim());
    if (ok) setName('');
  };

  return (
    <Section title="Saved views">
      <form className="save-form" onSubmit={submit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this view"
          maxLength={60}
          disabled={!apiOnline}
        />
        <button type="submit" className="btn btn-primary" disabled={!apiOnline || saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>

      {!apiOnline && <p className="hint warn">API is offline. Start the server to save and load views.</p>}

      {apiOnline && views.length === 0 && <p className="hint">Nothing saved yet.</p>}

      <ul className="views">
        {views.map((v) => (
          <li key={v.id} className={v.id === activeId ? 'is-active' : ''}>
            <button type="button" className="view-main" onClick={() => onLoad(v)}>
              <span className="view-swatch" style={{ background: v.backgroundColor }}>
                {v.wireframe && <i className="wire-mark" />}
              </span>
              <span className="view-text">
                <strong>{v.name}</strong>
                <small>
                  {v.model?.name || 'Model'} · {timeFmt.format(new Date(v.createdAt))}
                </small>
              </span>
            </button>
            <div className="view-actions">
              <button type="button" className="icon-btn" title="Copy share link" onClick={() => onCopyLink(v)}>
                ⧉
              </button>
              <button type="button" className="icon-btn" title="Delete" onClick={() => onDelete(v)}>
                ×
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
