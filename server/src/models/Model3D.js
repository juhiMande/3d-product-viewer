import mongoose from 'mongoose';

// Only metadata lives in Mongo. The file itself is on disk under /uploads.
const model3DSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, unique: true },
    format: { type: String, enum: ['glb', 'gltf'], required: true },
    size: { type: Number, required: true },
    storage: { type: String, enum: ['disk', 'blob'], default: 'disk' },
    // full URL for blob storage; disk files get their URL built per request
    url: { type: String },
  },
  { timestamps: true }
);

model3DSchema.methods.toDTO = function toDTO(baseUrl) {
  return {
    id: this._id.toString(),
    originalName: this.originalName,
    fileName: this.fileName,
    format: this.format,
    size: this.size,
    url: this.url || `${baseUrl}/uploads/${this.fileName}`,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Model3D', model3DSchema);
