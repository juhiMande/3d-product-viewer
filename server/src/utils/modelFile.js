import fs from 'node:fs/promises';
import path from 'node:path';

export const ALLOWED_EXT = ['.glb', '.gltf'];

export function extOf(fileName = '') {
  return path.extname(fileName).toLowerCase();
}

// Browsers send all sorts of mime types for 3D files (often application/octet-stream
// or an empty string), so the extension is checked here and the real content is
// checked after the file hits the disk.
export function isAllowedName(fileName) {
  return ALLOWED_EXT.includes(extOf(fileName));
}

/**
 * Looks at the actual bytes so a renamed .jpg doesn't get stored as a model.
 * GLB files start with the ASCII magic "glTF". A .gltf file is JSON with an
 * asset.version field.
 */
export async function sniffModelFile(filePath, ext) {
  const handle = await fs.open(filePath, 'r');
  try {
    if (ext === '.glb') {
      const buf = Buffer.alloc(12);
      await handle.read(buf, 0, 12, 0);
      const magic = buf.toString('ascii', 0, 4);
      const version = buf.readUInt32LE(4);
      if (magic !== 'glTF') return { ok: false, reason: 'File is not a valid GLB (bad header)' };
      if (version !== 2) return { ok: false, reason: `GLB version ${version} is not supported, expected 2` };
      return { ok: true };
    }

    const text = await handle.readFile({ encoding: 'utf8' });
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return { ok: false, reason: 'File is not valid glTF JSON' };
    }
    if (!json?.asset?.version) return { ok: false, reason: 'glTF file has no asset.version' };

    // A .gltf that points at external .bin/.png files can't be rendered on its own.
    const external = [...(json.buffers || []), ...(json.images || [])].filter(
      (b) => b.uri && !b.uri.startsWith('data:')
    );
    if (external.length) {
      return {
        ok: false,
        reason: 'This .gltf references external files (.bin/textures). Export it as a single .glb or with embedded data.',
      };
    }
    return { ok: true };
  } finally {
    await handle.close();
  }
}
