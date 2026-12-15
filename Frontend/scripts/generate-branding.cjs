/* global __dirname */
const fs = require('node:fs');
const path = require('node:path');
const { generateImageAsync } = require('@expo/image-utils');
const { PNG } = require('pngjs');
const root = path.resolve(__dirname, '..');
async function generate() {
 const output = path.join(root, 'assets/images/branding');
 fs.mkdirSync(output, { recursive: true });
 for (const [name, size, padding, backgroundColor] of [
  ['icon.png', 1024, 0, '#0A0907'],
  ['adaptive-foreground.png', 1024, 208, '#00000000'],
  ['splash-logo.png', 768, 0, '#0A0907'],
  ['favicon.png', 64, 0, '#0A0907'],
 ]) {
  const { source } = await generateImageAsync({ projectRoot: root, cacheType: 'native-branding-' + size + '-' + padding }, {
   src: path.join(root, 'assets/images/Logo.png'), name, width: size - padding * 2, height: size - padding * 2,
   resizeMode: 'contain', padding, backgroundColor, removeTransparency: name !== 'adaptive-foreground.png',
  });
  let outputBuffer = source;
  if (padding) {
   const resized = PNG.sync.read(source);
   const canvas = new PNG({ width: size, height: size });
   canvas.data.fill(0);
   PNG.bitblt(resized, canvas, 0, 0, resized.width, resized.height, padding, padding);
   outputBuffer = PNG.sync.write(canvas);
  }
  fs.writeFileSync(path.join(output, name), outputBuffer);
  console.log('Generated ' + name);
 }
}
generate().catch(error => { console.error(error.message); process.exitCode = 1; });
