import mongoose from 'mongoose';

const vec3Schema = new mongoose.Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    z: { type: Number, required: true },
  },
  { _id: false }
);

const cameraSchema = new mongoose.Schema(
  { position: { type: vec3Schema, required: true }, target: { type: vec3Schema, required: true } },
  { _id: false }
);

const hotspotSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    note: { type: String, trim: true, maxlength: 280, default: '' },
    position: { type: vec3Schema, required: true },
  },
  { _id: false }
);

const viewerSettingSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 60, default: 'Untitled view' },

    // The model this view was saved against. modelId is set for uploaded files,
    // built-in samples only have a url.
    model: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'Model3D', default: null },
      url: { type: String, required: true },
      name: { type: String, default: '' },
    },

    backgroundColor: { type: String, required: true },
    wireframe: { type: Boolean, default: false },

    environment: { type: String, default: 'studio' },
    autoRotate: { type: Boolean, default: false },
    material: {
      color: { type: String, default: null },
      finish: { type: String, default: 'original' },
    },
    camera: { type: cameraSchema, default: null },
    hotspots: { type: [hotspotSchema], default: [] },
  },
  { timestamps: true }
);

viewerSettingSchema.index({ createdAt: -1 });
viewerSettingSchema.index({ 'model.id': 1, createdAt: -1 });

viewerSettingSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

export default mongoose.model('ViewerSetting', viewerSettingSchema);
