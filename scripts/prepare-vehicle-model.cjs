const fs = require('node:fs');
const path = require('node:path');
// Rebuild the licensed local GLB without runtime Draco dependencies.
const root = path.resolve(__dirname, '..');
const draco3d = require(path.join(root, 'node_modules/draco3d'));
const dir = path.join(root, 'public/models/ferrari-458');
(async () => {
  const bytes = fs.readFileSync(path.join(dir, 'ferrari.glb'));
  const jsonLength = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  const sourceViews = doc.bufferViews;
  const binStart = 20 + jsonLength + 8;
  const binary = bytes.subarray(binStart);
  const module = await draco3d.createDecoderModule({});
  const decoder = new module.Decoder();
  const views = [], accessors = [], chunks = [];
  let offset = 0, vertices = 0, triangles = 0;
  const append = (typed, target) => {
    const padding = (4 - offset % 4) % 4;
    if (padding) { chunks.push(Buffer.alloc(padding)); offset += padding; }
    const buffer = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const view = views.length;
    views.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length, target });
    chunks.push(buffer); offset += buffer.length;
    return view;
  };
  const addAccessor = accessor => { accessors.push(accessor); return accessors.length - 1; };
  for (const meshDef of doc.meshes) {
    for (const primitive of meshDef.primitives) {
      const draco = primitive.extensions.KHR_draco_mesh_compression;
      const view = sourceViews[draco.bufferView];
      const compressed = binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
      const buffer = new module.DecoderBuffer();
      buffer.Init(new Int8Array(compressed), compressed.length);
      const mesh = new module.Mesh();
      const status = decoder.DecodeBufferToMesh(buffer, mesh);
      if (!status.ok()) throw new Error(status.error_msg());
      const count = mesh.num_points();
      vertices += count; triangles += mesh.num_faces();
      primitive.attributes = {};
      for (const semantic of ['POSITION', 'NORMAL']) {
        const attribute = decoder.GetAttributeByUniqueId(mesh, draco.attributes[semantic]);
        const data = new module.DracoFloat32Array();
        decoder.GetAttributeFloatForAllPoints(mesh, attribute, data);
        const source = Float32Array.from({ length: count * 3 }, (_, i) => data.GetValue(i));
        module.destroy(data);
        if (semantic === 'POSITION') {
          const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < source.length; i++) { min[i % 3] = Math.min(min[i % 3], source[i]); max[i % 3] = Math.max(max[i % 3], source[i]); }
          primitive.attributes.POSITION = addAccessor({ bufferView: append(source, 34962), componentType: 5126, count, type: 'VEC3', min, max });
        } else {
          // Each VEC3 SHORT vertex is padded to four-byte alignment as required by glTF.
          const normals = new Int16Array(count * 4);
          for (let i = 0; i < count; i++) for (let axis = 0; axis < 3; axis++) normals[i * 4 + axis] = Math.round(Math.max(-1, Math.min(1, source[i * 3 + axis])) * 32767);
          const bufferView = append(normals, 34962);
          views[bufferView].byteStride = 8;
          primitive.attributes.NORMAL = addAccessor({ bufferView, componentType: 5122, normalized: true, count, type: 'VEC3' });
        }
      }
      const indexCount = mesh.num_faces() * 3;
      const indices = new Uint16Array(indexCount);
      const face = new module.DracoInt32Array();
      for (let i = 0; i < mesh.num_faces(); i++) {
        decoder.GetFaceFromMesh(mesh, i, face);
        for (let j = 0; j < 3; j++) { const index = face.GetValue(j); if (index > 65535) throw new Error('Index overflow'); indices[i * 3 + j] = index; }
      }
      module.destroy(face);
      primitive.indices = addAccessor({ bufferView: append(indices, 34963), componentType: 5123, count: indexCount, type: 'SCALAR' });
      delete primitive.extensions;
      module.destroy(mesh); module.destroy(buffer); module.destroy(status);
    }
  }
  module.destroy(decoder);
  doc.bufferViews = views; doc.accessors = accessors;
  doc.extensionsUsed = ['KHR_mesh_quantization'];
  doc.extensionsRequired = ['KHR_mesh_quantization'];
  doc.asset.generator = 'FBX2glTF; AvtoPoisk offline Draco decode / unused UV removal / int16 normal packing';
  doc.asset.copyright = 'Ferrari 458 Italia by vicent091036, CC BY 4.0, via three.js r180 examples';
  doc.buffers = [{ byteLength: offset }];
  let bin = Buffer.concat(chunks);
  if (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(4 - bin.length % 4)]);
  let json = Buffer.from(JSON.stringify(doc));
  if (json.length % 4) json = Buffer.concat([json, Buffer.alloc(4 - json.length % 4, 32)]);
  const header = Buffer.alloc(20); header.write('glTF'); header.writeUInt32LE(2,4); header.writeUInt32LE(28+json.length+bin.length,8); header.writeUInt32LE(json.length,12); header.write('JSON',16);
  const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(bin.length,0); binHeader.writeUInt32LE(0x004e4942,4);
  const result = Buffer.concat([header,json,binHeader,bin]);
  fs.writeFileSync(path.join(dir,'ferrari-optimized.glb'), result);
  console.log({ file: 'ferrari-optimized.glb', bytes: result.length, vertices, triangles, primitives: doc.meshes.length });
})();
