const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');
function resolveNotificationMetadata(manifest) {
 manifest.manifest.$ = { ...manifest.manifest.$, 'xmlns:tools': 'http://schemas.android.com/tools' };
 const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
 // Create the entries before Expo's built-in notification mods run. Those mods preserve extra attributes.
 AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'com.google.firebase.messaging.default_notification_channel_id', 'promotions', 'value');
 AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'com.google.firebase.messaging.default_notification_color', '@color/notification_icon_color', 'resource');
 const overrides = {
  'com.google.firebase.messaging.default_notification_channel_id': 'android:value',
  'com.google.firebase.messaging.default_notification_color': 'android:resource',
 };
 for (const entry of app['meta-data'] || []) {
  const attribute = overrides[entry.$?.['android:name']];
  if (!attribute) continue;
  const existing = (entry.$['tools:replace'] || '').split(',').map(value => value.trim()).filter(Boolean);
  entry.$['tools:replace'] = [...new Set([...existing, attribute])].join(',');
 }
 return manifest;
}
module.exports = config => withAndroidManifest(config, result => {
 result.modResults = resolveNotificationMetadata(result.modResults);
 return result;
});
module.exports.resolveNotificationMetadata = resolveNotificationMetadata;
