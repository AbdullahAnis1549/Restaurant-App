/* global __dirname */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const env = { ...process.env };
try { for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) { const match = line.match(/^([A-Z0-9_]+)=(.*)$/); if (match && !env[match[1]]) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, ''); } } catch { /* Optional local env. */ }
const config = require('../config/googleSignIn').readGoogleSignInConfig(env);
const status = { serverWebClientId: Boolean(config.webClientId), iosClientId: Boolean(config.iosClientId), iosUrlScheme: Boolean(config.iosUrlScheme) };
console.log(JSON.stringify(status, null, 2));
if (!status.serverWebClientId) console.log('Next: create the server Web application OAuth client in Google Cloud Console; set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and backend GOOGLE_WEB_CLIENT_ID to the same value. This is not browser sign-in.');
if (!status.iosClientId) console.log('iOS: create an iOS OAuth client matching your bundle ID and set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, or download an updated GoogleService-Info.plist.');
console.log('Android: register the SHA-1 of the certificate that will actually sign your installed app. This cannot be validated without that certificate/configuration.');
