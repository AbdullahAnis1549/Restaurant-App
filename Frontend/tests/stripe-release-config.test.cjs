const test = require('node:test');
const assert = require('node:assert/strict');
const { patchStripeReleaseLint } = require('../plugins/withStripeReleaseLintFix');
test('release fix targets only optional Stripe issuing runtime dependency and is idempotent', () => {
 const original = 'buildscript { repositories { google() } }';
 const patched = patchStripeReleaseLint(original);
 assert.ok(patched.startsWith(original));
 assert.ok(patched.includes('p.name == "stripe_stripe-react-native"'));
 assert.ok(patched.includes('com.stripe:stripe-android-issuing-push-provisioning'));
 assert.ok(patched.includes('it.name == "play-services-tapandpay"'));
 assert.ok(!patched.includes('checkReleaseBuilds false'));
 assert.equal(patchStripeReleaseLint(patched), patched);
});

test('phone preview keeps minification and scopes missing-class suppression to optional Stripe issuing', () => {
 const previous = process.env.EAS_BUILD_PROFILE;
 process.env.EAS_BUILD_PROFILE = 'preview';
 try {
  const config = require('../app.config')({ config: require('../app.json').expo });
  const android = config.plugins.find(p => Array.isArray(p) && p[0] === 'expo-build-properties')[1].android;
  assert.equal(android.extraProguardRules, '-dontwarn com.stripe.android.pushProvisioning.**');
  assert.deepEqual(android.buildArchs, ['armeabi-v7a', 'arm64-v8a']);
  assert.notEqual(android.enableMinifyInReleaseBuilds, false);
 } finally { if (previous === undefined) delete process.env.EAS_BUILD_PROFILE; else process.env.EAS_BUILD_PROFILE = previous; }
});
