const { readGoogleSignInConfig } = require('./config/googleSignIn');
// Firebase client files belong beside this file. Backend private keys never go here.
module.exports = ({ config }) => {
 const googleSignIn = readGoogleSignInConfig();
 return ({
 ...config,
 name: 'Zaykora',
 extra: { ...config.extra, googleSignIn: { webClientId: googleSignIn.webClientId, iosClientId: googleSignIn.iosClientId } },
 android: { ...config.android, package: process.env.ANDROID_APPLICATION_ID || 'com.zaykora.restaurant', googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json' },
 ios: { ...config.ios, bundleIdentifier: process.env.IOS_BUNDLE_IDENTIFIER || 'com.zaykora.restaurant', googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST || './GoogleService-Info.plist', infoPlist: { ...config.ios?.infoPlist, UIBackgroundModes: ['remote-notification'] } },
 plugins: [
  ...config.plugins.filter(p => !['expo-build-properties', '@react-native-google-signin/google-signin'].includes(Array.isArray(p) ? p[0] : p)),
  'expo-secure-store',
  ['@stripe/stripe-react-native', { enableGooglePay: false }],
  './plugins/withStripeReleaseLintFix',
  ['expo-build-properties', { android: { extraProguardRules: '-dontwarn com.stripe.android.pushProvisioning.**', ...(process.env.EAS_BUILD_PROFILE === 'preview' ? { buildArchs: ['armeabi-v7a', 'arm64-v8a'] } : {}) }, ios: { useFrameworks: 'dynamic' } }],
  ...(googleSignIn.iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme: googleSignIn.iosUrlScheme, iosDependencyManager: 'spm' }]] : []),
  ['expo-notifications', { color: '#F5C66B', defaultChannel: 'promotions', enableBackgroundRemoteNotifications: true }],
  './plugins/withNotificationManifest',
 ],
});
};
