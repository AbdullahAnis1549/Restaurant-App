# Android and iOS Google sign-in: Google Console setup

Google sign-in code is implemented for the native Android/iOS app only. Web keeps email/password authentication and shows no Google button. No cloud builds were started. Google OAuth client IDs are configured explicitly through environment variables; Firebase files are used only for push notifications.

This implementation uses the native Google SDK to obtain a Google ID token, verifies that token with the official google-auth-library on your backend, then issues the restaurant's existing JWT session. Firebase continues to handle push notifications. Signing in does not create a Firebase Authentication user because the restaurant accounts live in MongoDB.

## 1. Open the same Google project

1. Open https://console.cloud.google.com/ and select the Google Cloud project containing your OAuth clients.
2. Search for Google Auth Platform. If the older interface is shown, use APIs & Services > OAuth consent screen / Credentials.

Your backend private Firebase service-account JSON is not an OAuth client ID. Do not upload it as an Android or iOS client config.

## 2. Configure the Google consent screen

In Google Auth Platform:

1. Branding: set app name Zaykora, user support email and developer contact email.
2. Audience: choose External for normal Gmail/customer accounts. Internal is only for an eligible Workspace organization and restricts who can sign in.
3. If the app is in Testing, add your own Google email and other test users where the console offers that option.
4. Request only basic identity information (openid, email and profile). This app does not need Gmail, Drive or offline API access.
5. Save. Before a public release, complete the applicable branding/publishing requirements shown for your project's configuration.

## 3. Create or reuse the SERVER client ID

Google Auth Platform > Clients > Create client > Web application.

- Name: Zaykora mobile backend
- This is the SERVER audience for Google tokens from both mobile apps.
- Do not add browser origins or redirect URLs for this native token flow.
- Copy Client ID, ending in .apps.googleusercontent.com.
- No client secret is needed by this implementation.

Even though its type is Web application, this does NOT add Google authentication to your website. Android/iOS SDKs need a server client ID to issue the ID token your backend verifies.

An existing Google Cloud OAuth client can be reused. Firebase Authentication and its Google provider are not required.

Add the EXACT SAME ID in both places, preserving your existing settings:

Frontend/.env:

    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=PASTE_SERVER_CLIENT_ID_HERE

Backend/.env:

    GOOGLE_WEB_CLIENT_ID=PASTE_THE_SAME_SERVER_CLIENT_ID_HERE

These are public client IDs, not passwords or client secrets. Never put an OAuth client secret or service-account private key in EXPO_PUBLIC variables.

## 4. Configure Android OAuth

Configured package: com.zaykora.restaurant (Frontend/app.config.js). Use your actual package if you change it; it must match Firebase and Google Console exactly.

Google Auth Platform > Clients > Create client > Android:

1. Name: Zaykora Android.
2. Package name: com.zaykora.restaurant.
3. SHA-1: fingerprint of the certificate that will actually sign your installed app.
4. Create/save.

Register each installed APK signing SHA-1 directly in its Android OAuth client in Google Auth Platform. Firebase google-services.json remains required separately for push notifications; it does not provide login client IDs.

IMPORTANT: fingerprints depend on signing credentials, not your Wi-Fi IP, Firebase API key or package name. Do not invent a fingerprint and do not generate a throwaway signing key just to fill this field.

You requested no builds yet. You can finish consent screen and client IDs now; finish fingerprint registration when your real signing certificate is available.

Later, for an EAS-signed app, inspect its real signing credentials without launching a build:

    cd Frontend
    npx eas-cli@latest credentials --platform android

If the project is not linked or credentials do not exist yet, complete that when you decide to prepare Android signing. For a local Android Studio debug build, use the existing debug keystore's SHA-1. On this PC no standard ~/.android/debug.keystore was found at setup time.

For Google Play distribution, add the Play App Signing certificate's SHA-1 from Play Console > App integrity / App signing. Upload keys and Play app-signing keys may differ. Register each package + SHA-1 combination actually used. If Google says a package/fingerprint is already registered, locate/reuse its existing OAuth client rather than creating duplicates.

## 5. Configure iOS OAuth

Google Auth Platform > Clients > Create client > iOS:

1. Name: Zaykora iOS.
2. Bundle ID: com.zaykora.restaurant (must match Frontend/app.config.js and the iOS Firebase app).
3. Create and copy its iOS Client ID.

Frontend/.env:

    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=PASTE_IOS_CLIENT_ID_HERE

The app config derives the reversed URL scheme automatically. For example:

    iOS client ID: 12345-abcdef.apps.googleusercontent.com
    URL scheme:   com.googleusercontent.apps.12345-abcdef

Alternatively, download a fresh GoogleService-Info.plist from Firebase after Google OAuth is configured. If it contains CLIENT_ID and REVERSED_CLIENT_ID, app.config.js reads them automatically. Do not hand-edit Firebase config files to invent IDs.

Once a real iOS ID/scheme is available, app.config.js enables the Google Sign-In Expo plugin with that scheme and SPM. RNFirebase 27 and Google Sign-In use SPM/dynamic frameworks together. Native directories are generated by Expo; do not edit Xcode/Gradle files by hand.

Creating a Google iOS OAuth client does not require an APNs .p8 key. iOS push notification credentials and Apple signing/membership for installed distribution are separate concerns.

## 6. Check configuration locally (no build)

From Frontend:

    node scripts/check-google-signin.cjs
    npx expo config --type public
    npx tsc --noEmit

The checker reports whether client IDs/scheme are available. It cannot prove an Android signing fingerprint matches a future APK. app.config.js reads the server client from the matching Android Firebase config when present, but an explicit EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID takes precedence.

Restart the backend after setting GOOGLE_WEB_CLIENT_ID, and restart Metro after changing Frontend/.env. Public OAuth values also need to be set in the EAS environment when you build later, because local .env files are excluded from EAS uploads. The Firebase client files are allowed by Frontend/.easignore.

## 7. Native testing later

No build is necessary to run backend unit tests or finish console configuration. Actual account-picker/login testing needs an installed native development/production build containing @react-native-google-signin/google-signin. Expo Go does not include that native module.

When you decide to build later:

- Install the new app on Android/iOS, choose Sign in with Google and complete Google's account picker.
- New Google email: creates a customer account and restores the normal restaurant session.
- Existing password email: sign in with your password first, open Profile > Google sign-in > Connect Google account, enter your current restaurant password and choose the SAME Google email. Afterwards Google login uses the same account, orders and saved data.
- Cancelling the Google picker does not create an account or show a login failure.
- Blocked users and admin accounts cannot enter through the customer Google route.
- Signing out clears the local restaurant session and Google SDK sign-in state.
- Web has no Google button and retains its existing login flow.

Use HTTPS for production API calls. A Google ID token must not be logged, hardcoded or put in a URL. The backend validates Google's signature, issuer, expiry, audience and verified email, and keys the identity by Google's stable subject ID. Matching email alone never silently links a password account.

## Troubleshooting

- DEVELOPER_ERROR / code 10: wrong package, wrong installed APK certificate SHA-1, or wrong server client ID/project. Firebase API keys are not OAuth client IDs.
- Server returns 503: set Backend/.env GOOGLE_WEB_CLIENT_ID to the same server client ID used on the mobile side and restart the backend.
- Token verification fails: verify mobile/backend server IDs match; check token expiry and device/server time.
- iOS callback does not return: verify iOS client ID, bundle ID and reversed URL scheme; a fresh native build is needed after changing native URL schemes.
- Existing email conflict: use the explicit Profile linking flow; do not create a second account.
- Native module missing / Expo Go: code is ready, but actual Google login waits for a build containing the SDK.

## Verification

Backend:

    npm run test:google-auth
    npm run test:notifications

Tests use identity/database stubs and do not sign into a real person's Google account. Google Console settings and physical-device sign-in remain unverified until you configure real client IDs and use a signed native build.

Official references:

- Google backend authentication: https://developers.google.com/identity/sign-in/android/backend-auth
- Expo setup: https://react-native-google-signin.github.io/docs/setting-up/expo
- OAuth client IDs / Android SHA-1: https://react-native-google-signin.github.io/docs/setting-up/get-config-file
- Native SDK configuration: https://react-native-google-signin.github.io/docs/original

## Direct OAuth configuration

The app uses EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID directly. Backend GOOGLE_WEB_CLIENT_ID must equal the mobile server client ID. No Firebase Auth SDK or Firebase ID token is used. Development and preview EAS profiles include the public API URL and OAuth IDs explicitly because local .env is excluded from the upload. No private secrets belong in eas.json. Native Google login must be verified on an installed Android/iOS build.
