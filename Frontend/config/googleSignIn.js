// OAuth clients come directly from Google Auth Platform, independently of Firebase push config.
function readGoogleSignInConfig(env = process.env) {
 const clientId = (value, key) => {
  const result = (value || '').trim();
  if (result && !/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(result)) throw new Error(key + ' must be a Google OAuth client ID.');
  return result;
 };
 const webClientId = clientId(env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
 const iosClientId = clientId(env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID');
 const iosUrlScheme = iosClientId ? 'com.googleusercontent.apps.' + iosClientId.replace('.apps.googleusercontent.com', '') : '';
 return { webClientId, iosClientId, iosUrlScheme };
}
module.exports = { readGoogleSignInConfig };
