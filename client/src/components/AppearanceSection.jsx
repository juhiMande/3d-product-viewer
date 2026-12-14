import { ColorInput, Row, Section, Segmented, Toggle } from './ui.jsx';
import { BACKGROUND_SWATCHES, ENVIRONMENTS, FINISHES, TINT_SWATCHES } from '../constants.js';

export function SceneSection({ look, onChange }) {
  return (
    <Section title="Scene">
      <Row label="Background" htmlFor="bg-color">
        <ColorInput
          id="bg-color"
          value={look.backgroundColor}
          swatches={BACKGROUND_SWATCHES}
          onChange={(v) => onChange({ backgroundColor: v })}
        />
      </Row>
      <div className="stack">
        <span className="label">Lighting (HDRI)</span>
        <Segmented
          label="Environment"
          options={ENVIRONMENTS}
          value={look.environment}
          onChange={(v) => onChange({ environment: v })}
        />
      </div>
      <Row label="Wireframe" htmlFor="wireframe">
        <Toggle id="wireframe" checked={look.wireframe} onChange={(v) => onChange({ wireframe: v })} />
      </Row>
      <Row label="Auto rotate" htmlFor="autorotate">
        <Toggle id="autorotate" checked={look.autoRotate} onChange={(v) => onChange({ autoRotate: v })} />
      </Row>
    </Section>
  );
}

export function MaterialSection({ look, onChange }) {
  return (
    <Section
      title="Material"
      aside={
        (look.materialColor || look.finish !== 'original') && (
          <button
            type="button"
            className="link"
            onClick={() => onChange({ materialColor: null, finish: 'original' })}
          >
            Reset
          </button>
        )
      }
    >
      <Row label="Tint" htmlFor="tint">
        <ColorInput
          id="tint"
          value={look.materialColor}
          swatches={TINT_SWATCHES}
          onChange={(v) => onChange({ materialColor: v })}
        />
      </Row>
      <div className="stack">
        <span className="label">Finish</span>
        <Segmented label="Finish" options={FINISHES} value={look.finish} onChange={(v) => onChange({ finish: v })} />
      </div>
    </Section>
  );
}
