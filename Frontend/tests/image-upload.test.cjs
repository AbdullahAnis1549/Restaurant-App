/* global __dirname */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, dependencies = {}) {
 const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const module = { exports: {} };
 vm.runInNewContext(source, { module, exports: module.exports, require: name => { if (name in dependencies) return dependencies[name]; throw Error('Unexpected import ' + name); }, Blob, Uint8Array, TextEncoder, Math, Symbol, Error }, { filename: file });
 return module.exports;
}
function expoMultipart() {
 class NativeForm { constructor() { this._parts = []; } }
 const { installFormDataPatch } = load(path.join(root, 'node_modules/expo/src/winter/FormData.ts'));
 const Form = installFormDataPatch(NativeForm);
 const { convertFormDataAsync } = load(path.join(root, 'node_modules/expo/src/winter/fetch/convertFormData.ts'), { '../../utils/blobUtils': { blobToArrayBufferAsync: blob => blob.arrayBuffer() } });
 return { Form, convert: convertFormDataAsync };
}
test('legacy native URI parts reproduce the Expo multipart error', async () => {
 const { Form, convert } = expoMultipart();
 const form = new Form(); form.append('image', { uri: 'file:///photo.jpg', name: 'photo.jpg', type: 'image/jpeg' });
 await assert.rejects(convert(form), /Unsupported FormDataPart implementation/);
});
test('dish/category/logo native File parts serialize through the actual Expo multipart encoder', async () => {
 const bytes = new Uint8Array([80, 78, 71]);
 class File { constructor(uri) { this.uri = uri; this.exists = true; this.name = 'photo.png'; this.type = 'image/png'; } async bytes() { return bytes; } }
 const { appendUploadImage } = load(path.join(root, 'src/services/uploadImage.native.ts'), { 'expo-file-system': { File } });
 for (const field of ['image', 'logo']) {
  const { Form, convert } = expoMultipart(); const form = new Form(); form.append('name', 'Upload test');
  await appendUploadImage(form, field, { uri: 'file:///photo.png' }, 'fallback.png');
  const result = await convert(form, 'test-boundary'); const body = new TextDecoder().decode(result.body);
  assert.ok(body.includes('name="' + field + '"; filename="photo.png"'));
  assert.ok(body.includes('content-type: image/png')); assert.ok(body.includes('PNG')); assert.ok(body.includes('Upload test'));
 }
});
test('missing native photo reports a recoverable error before sending', async () => {
 class File { constructor() { this.exists = false; } }
 const { appendUploadImage } = load(path.join(root, 'src/services/uploadImage.native.ts'), { 'expo-file-system': { File } });
 await assert.rejects(appendUploadImage({ append() { throw Error('Must not append'); } }, 'image', { uri: 'file:///gone.png' }, 'photo.png'), /Choose the image again/);
});
