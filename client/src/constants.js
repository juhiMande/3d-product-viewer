export const SAMPLE_MODELS = [
  { name: 'Sheen Chair', url: '/models/sheen-chair.glb' },
  { name: 'Damaged Helmet', url: '/models/damaged-helmet.glb' },
];

export const DEFAULT_LOOK = {
  backgroundColor: '#e9e6e1',
  wireframe: false,
  environment: 'studio',
  autoRotate: false,
  materialColor: null,
  finish: 'original',
};

export const BACKGROUND_SWATCHES = ['#e9e6e1', '#ffffff', '#c9d3cf', '#2b2d31', '#101113'];
export const TINT_SWATCHES = ['#b5543a', '#3f5e4f', '#2f4a6d', '#d8c3a5', '#1f1f1f'];

export const ENVIRONMENTS = [
  { value: 'studio', label: 'Studio' },
  { value: 'sunset', label: 'Sunset' },
  { value: 'city', label: 'Street' },
  { value: 'none', label: 'Off' },
];

export const FINISHES = [
  { value: 'original', label: 'Original' },
  { value: 'matte', label: 'Matte' },
  { value: 'glossy', label: 'Gloss' },
  { value: 'metallic', label: 'Metal' },
];

export const MAX_UPLOAD_MB = 50;
