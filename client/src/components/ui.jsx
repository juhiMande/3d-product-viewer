// Small form primitives shared by the sidebar sections.

export function Section({ title, aside, children }) {
  return (
    <section className="section">
      <header className="section-head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Row({ label, children, htmlFor }) {
  return (
    <div className="row">
      <label htmlFor={htmlFor}>{label}</label>
      <div className="row-control">{children}</div>
    </div>
  );
}

export function Toggle({ id, checked, onChange, disabled }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
      disabled={disabled}
    >
      <span />
    </button>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          className={value === opt.value ? 'is-active' : ''}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function ColorInput({ id, value, onChange, swatches = [] }) {
  return (
    <div className="color-input">
      {swatches.map((c) => (
        <button
          key={c}
          type="button"
          className={`swatch ${value?.toLowerCase() === c ? 'is-active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={`Use ${c}`}
        />
      ))}
      <label className="swatch swatch-picker" title="Pick any colour">
        <input id={id} type="color" value={value || '#ffffff'} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}
