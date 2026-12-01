const test = require('node:test');
const assert = require('node:assert/strict');
const { readGoogleSignInConfig } = require('../config/googleSignIn');
test('Google OAuth configuration is independent of Firebase files', () => {
 assert.deepEqual(readGoogleSignInConfig({ GOOGLE_SERVICES_JSON: 'missing.json', GOOGLE_SERVICE_INFO_PLIST: 'missing.plist' }), { webClientId: '', iosClientId: '', iosUrlScheme: '' });
 const config = readGoogleSignInConfig({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '123-server.apps.googleusercontent.com', EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: '123-ios.apps.googleusercontent.com' });
 assert.equal(config.webClientId, '123-server.apps.googleusercontent.com');
 assert.equal(config.iosUrlScheme, 'com.googleusercontent.apps.123-ios');
});
test('Firebase API keys and malformed OAuth IDs cannot configure Google sign-in', () => {
 assert.throws(() => readGoogleSignInConfig({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'AIza-not-an-oauth-client' }), /OAuth client ID/);
});
