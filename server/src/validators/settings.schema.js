import mongoose from 'mongoose';
import { z } from 'zod';

const hexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i, 'Must be a hex color like #1e1e1e');

const vec3 = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});

const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), 'Not a valid id');

export const ENVIRONMENTS = ['none', 'studio', 'sunset', 'city'];
export const FINISHES = ['original', 'matte', 'glossy', 'metallic'];

export const createSettingsSchema = z.object({
  name: z.string().trim().max(60).optional(),
  model: z.object({
    id: objectId.nullable().optional(),
    url: z.string().trim().min(1, 'model.url is required').max(2048),
    name: z.string().trim().max(200).optional(),
  }),
  backgroundColor: hexColor,
  wireframe: z.boolean(),
  environment: z.enum(ENVIRONMENTS).optional(),
  autoRotate: z.boolean().optional(),
  material: z
    .object({
      color: hexColor.nullable().optional(),
      finish: z.enum(FINISHES).optional(),
    })
    .optional(),
  camera: z.object({ position: vec3, target: vec3 }).nullable().optional(),
  hotspots: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        note: z.string().trim().max(280).optional(),
        position: vec3,
      })
    )
    .max(50)
    .optional(),
});

export const listSettingsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  modelId: objectId.optional(),
});
