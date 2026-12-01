const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveNotificationMetadata } = require('../plugins/withNotificationManifest');
test('Expo notification values override Firebase defaults without changing unrelated metadata', () => {
 const channel = { $: { 'android:name': 'com.google.firebase.messaging.default_notification_channel_id', 'android:value': 'promotions' } };
 const color = { $: { 'android:name': 'com.google.firebase.messaging.default_notification_color', 'android:resource': '@color/notification_icon_color' } };
 const other = { $: { 'android:name': 'other', 'android:value': 'keep' } };
 const manifest = { manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' }, 'meta-data': [channel, color, other] }] } };
 resolveNotificationMetadata(manifest);
 assert.equal(channel.$['tools:replace'], 'android:value');
 assert.equal(color.$['tools:replace'], 'android:resource');
 assert.equal(channel.$['android:value'], 'promotions');
 assert.equal(other.$['tools:replace'], undefined);
 const first = JSON.stringify(manifest); resolveNotificationMetadata(manifest); assert.equal(JSON.stringify(manifest), first);
});

test('override entries exist when plugin runs before Expo notification metadata is generated', () => {
 const manifest = { manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] } };
 resolveNotificationMetadata(manifest);
 const entries = manifest.manifest.application[0]['meta-data'];
 assert.equal(entries.length, 2);
 assert.ok(entries.every(entry => entry.$['tools:replace']));
});
