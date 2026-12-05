// The exported card contains static, indexed meshes in a shared coordinate system.
export async function loadCard(gl) {
  const response = await fetch('./assets/PASSTHRU-001.glb?v=1.0.0');
  if (!response.ok) throw Error('Card model unavailable (' + response.status + ')');
  const bytes = await response.arrayBuffer();
  const header = new DataView(bytes);
  const jsonLength = header.getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength)));
  const binary = new Uint8Array(bytes, 28 + jsonLength);
  const buffers = model.bufferViews.map(view => {
    const target = view.target || gl.ARRAY_BUFFER;
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    const start = view.byteOffset || 0;
    gl.bufferData(target, binary.subarray(start, start + view.byteLength), gl.STATIC_DRAW);
    return buffer;
  });
  const parts = [];
  for (const node of model.nodes) {
    for (const primitive of model.meshes[node.mesh].primitives) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      for (const [location, semantic] of ['POSITION', 'NORMAL'].entries()) {
        const a = model.accessors[primitive.attributes[semantic]];
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[a.bufferView]);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, a.componentType, false,
          model.bufferViews[a.bufferView].byteStride || 0, a.byteOffset || 0);
      }
      const indices = model.accessors[primitive.indices];
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[indices.bufferView]);
      const material = model.materials[primitive.material];
      const color = material.pbrMetallicRoughness?.baseColorFactor || [.42,.44,.43,1];
      parts.push({vao, indices, color, name: node.name, aperture: node.name === 'Model02_Boolean.003'});
    }
  }
  gl.bindVertexArray(null);
  return parts;
}
