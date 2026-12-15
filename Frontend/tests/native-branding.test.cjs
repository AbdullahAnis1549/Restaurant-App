/* global __dirname */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('typescript'), { PNG } = require('pngjs');
const root = path.resolve(__dirname, '..');
const read = name => PNG.sync.read(fs.readFileSync(path.join(root, 'assets/images/branding', name)));
test('native config uses branded PNG assets for all launcher and splash appearances', () => {
 const config = require('../app.config')({ config: require('../app.json').expo });
 assert.equal(config.name, 'Zaykora'); assert.equal(config.icon, './assets/images/branding/icon.png');
 assert.equal(config.ios.icon, config.icon); assert.equal(config.android.adaptiveIcon.backgroundColor, '#0A0907');
 assert.equal(config.android.adaptiveIcon.backgroundImage, undefined); assert.equal(config.android.adaptiveIcon.monochromeImage, undefined);
 const splash = config.plugins.filter(p => Array.isArray(p) && p[0] === 'expo-splash-screen'); assert.equal(splash.length, 1);
 assert.equal(splash[0][1].resizeMode, 'contain'); assert.equal(splash[0][1].backgroundColor, '#0A0907');
 assert.deepEqual(splash[0][1].dark, { backgroundColor: '#0A0907', image: splash[0][1].image });
 for (const asset of [config.icon, config.ios.icon, config.android.adaptiveIcon.foregroundImage, splash[0][1].image, config.web.favicon]) assert.ok(fs.existsSync(path.resolve(root, asset)));
 assert.equal(config.android.package, 'com.zaykora.restaurant'); assert.equal(config.ios.bundleIdentifier, 'com.zaykora.restaurant');
});
test('iOS icon is opaque 1024px and adaptive artwork stays inside the launcher safe circle', () => {
 const icon = read('icon.png'); assert.equal(icon.width, 1024); assert.equal(icon.height, 1024);
 for (let i = 3; i < icon.data.length; i += 4) assert.equal(icon.data[i], 255);
 const adaptive = read('adaptive-foreground.png'); let minX = 1024, minY = 1024, maxX = -1, maxY = -1, artwork = 0;
 for (let y = 0; y < adaptive.height; y++) for (let x = 0; x < adaptive.width; x++) {
  const i = (y * adaptive.width + x) * 4; const [r, g, b, a] = adaptive.data.subarray(i, i + 4);
  if (a) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  if (a && (r > 75 || g > 75 || b > 75)) { artwork++; assert.ok(Math.hypot(x - 511.5, y - 511.5) <= 1024 / 3, 'Artwork outside safe circle'); }
 }
 assert.ok(artwork > 10000); assert.deepEqual([minX, minY, maxX, maxY], [208, 208, 815, 815]); assert.equal(read('splash-logo.png').width, 768);
});
function startup(platform, rejectHide = false) {
 const calls = [], ref = { current: false }; let initialized = false;
 const React = { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), useEffect() {}, useCallback: fn => fn, useRef: () => ref };
 const splash = { preventAutoHideAsync: () => { calls.push('hold'); return Promise.resolve(); }, setOptions: options => calls.push(options), hideAsync: () => { calls.push('hide'); return rejectHide ? Promise.reject(new Error('unavailable')) : Promise.resolve(); } };
 const source = fs.readFileSync(path.join(root, 'src/app/_layout.tsx'), 'utf8');
 const output = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
 const module = { exports: {} };
 const dependencies = { react: React, 'react-native': { Platform: { OS: platform }, View: 'View', ActivityIndicator: 'Spinner' }, 'expo-splash-screen': splash, '../store': { useAppDispatch: () => () => {}, useAppSelector: fn => fn({ auth: { initialized } }) } };
 vm.runInNewContext(output + '\nexports.initializerForTest = AppInitializer;', { module, exports: module.exports, require: name => dependencies[name] || { default: 'Stub' } });
 return { calls, render: ready => { initialized = ready; return module.exports.initializerForTest({ children: 'App' }); } };
}
test('native splash waits for session readiness AND first layout and hides only once', () => {
 const app = startup('android'); assert.equal(app.calls[0], 'hold'); assert.equal(app.render(false), null);
 assert.equal(app.calls.filter(c => c === 'hide').length, 0); const ready = app.render(true);
 assert.equal(app.calls.filter(c => c === 'hide').length, 0); ready.props.onLayout(); ready.props.onLayout();
 assert.equal(app.calls.filter(c => c === 'hide').length, 1);
});
test('web preserves its loading UI without invoking native splash methods', () => {
 const app = startup('web'); assert.ok(app.render(false)); app.render(true).props.onLayout(); assert.equal(app.calls.length, 0);
});
test('native hide failure is caught without breaking rendered app content', async () => {
 const app = startup('ios', true), layout = app.render(true); layout.props.onLayout(); await new Promise(resolve => setImmediate(resolve)); assert.equal(layout.props.children[0], 'App');
});
