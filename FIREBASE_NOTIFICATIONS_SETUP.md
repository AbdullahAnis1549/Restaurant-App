# Zaykora: Firebase notifications with Expo (Android + iOS)

Implementation is ready in this repository. Real delivery still requires your own Firebase client files, a private backend credential, Apple APNs credentials and fresh installed native builds. No real campaigns were sent during implementation.

## What is included

- Admin panel > Promotions & Coupons: notification composer, phone preview, all eligible app customers or selected customers, coupon creation/attachment and delivery history.
- Customer bell > Offers & notifications: personal inbox, read/unread, coupon code and Use coupon button (prefills the cart).
- A selected-customer coupon is private: the backend checks the authenticated customer at coupon application AND order creation. Sharing its code does not grant another account access.
- Public coupons work for anyone with the code. Coupons are reusable until expiry, subject to minimum order and discount cap; they are not single-use vouchers.
- All app users means active customers with a registered device and an unexpired login session, even if the app is in the background or closed. Selected customers without a device receive an inbox record, with no push delivery.
- Blocked accounts and expired registrations are excluded. Multiple devices per customer are supported; invalid Firebase tokens are removed.
- Android AND iOS use Firebase FCM tokens. iOS delivery travels through APNs linked to the same Firebase project. The Expo Push Service is not used.

## 1. Confirm application IDs

Configured defaults in Frontend/app.config.js:

- Android package: com.zaykora.restaurant
- iOS bundle identifier: com.zaykora.restaurant

If you already published either app, use its existing exact ID. Set ANDROID_APPLICATION_ID and IOS_BUNDLE_IDENTIFIER, or edit the defaults BEFORE creating Firebase apps/builds. App identifiers, downloaded Firebase config files and Apple identifiers must match.

## 2. Create a Firebase project and Android app

1. Open https://console.firebase.google.com and create/select your project.
2. Project settings > General > Your apps > Add app > Android.
3. Enter the exact Android package above. A SHA fingerprint is not required for basic FCM messaging.
4. Download google-services.json to:

   Frontend/google-services.json

5. In Google Cloud Console for the same project, verify Firebase Cloud Messaging API (HTTP v1) is enabled. Do not use legacy server keys.

## 3. Add the iOS app and APNs credentials

1. Firebase > Project settings > General > Add app > iOS.
2. Enter the exact iOS bundle identifier and download:

   Frontend/GoogleService-Info.plist

3. In your Apple Developer account, register the matching explicit App ID and enable Push Notifications.
4. Apple Developer > Certificates, Identifiers & Profiles > Keys: create an APNs authentication key with Apple Push Notifications service access. Download its .p8 file and record its Key ID and your Apple Team ID.
5. Firebase > Project settings > Cloud Messaging > your Apple app > APNs Authentication Key: upload the .p8 key, Key ID and Team ID. If Apple offers separate development/production credential slots, configure the environments you will test/release.
6. EAS must use a provisioning profile for the same App ID that includes Push Notifications. Rebuild after capability/config changes.

The Expo notifications plugin configures remote-notification background mode and push entitlements. React Native Firebase 27 is configured with dynamic iOS frameworks, as required by its Swift Package Manager integration. Do not switch it to static frameworks. Use the matching supported EAS/Xcode image; current RNFirebase docs require Xcode 26.2 or newer. A paid Apple Developer membership and a physical iPhone are needed for this end-to-end setup.

## 4. Configure the private backend credential

1. Firebase > Project settings > Service accounts > Firebase Admin SDK > Generate new private key.
2. Save it ONLY on the backend, for example:

   Backend/secrets/firebase-admin.json

3. Add this line to Backend/.env without replacing your existing MongoDB/JWT/etc. settings:

   GOOGLE_APPLICATION_CREDENTIALS=./secrets/firebase-admin.json

4. Run the backend with Backend as its working directory:

   cd Backend
   npm install
   npm start

The private JSON key must never be put in Frontend, a mobile build, EXPO_PUBLIC variables or a public repository. The secrets directory is ignored by Git. On Google-hosted infrastructure, Application Default Credentials may be used by setting FIREBASE_USE_ADC=true and granting the service account Firebase messaging permissions. A secret-manager-injected FIREBASE_SERVICE_ACCOUNT_JSON is also supported on the backend.

Keep the service account in the SAME Firebase project as both mobile apps. Missing configuration produces a clear error when the admin queues a campaign; no fake success is reported.

## 5. Configure the mobile API URL

Copy the values from Frontend/firebase.env.example into Frontend/.env and replace the example hostname:

   EXPO_PUBLIC_API_URL=https://your-api.example.com/api

The phone must be able to reach this backend. localhost on a physical phone points to the phone, not your PC. Use a reachable HTTPS API in production. Set EXPO_PUBLIC_API_URL in each EAS environment too; values are embedded when the JS bundle is built. Never put server secrets in EXPO_PUBLIC variables.

The backend uses the existing PORT, MONGO_URI and JWT_SECRET settings. API and Socket.IO share the same server; no separate Firebase HTTP server is needed.

## 6. Build and install real Expo apps

From Frontend:

   npm install
   npx eas-cli@latest login
   npx eas-cli@latest init

Link/create the EAS project. If EAS asks you to add extra.eas.projectId to app.config.js, keep the existing returned config and add the project ID it provides. Do not invent an ID.

Register an iOS test device if needed:

   npx eas-cli@latest device:create

Build development clients:

   npx eas-cli@latest build --platform android --profile development
   npx eas-cli@latest build --platform ios --profile development

Install each build on its physical phone. Start Metro:

   npx expo start --dev-client

Expo Go does not contain React Native Firebase. Reinstall a freshly built development/production app after adding native modules or changing Firebase files. Web supports the admin panel and inbox but does not register mobile push tokens.

Frontend/.easignore permits the Firebase CLIENT files to be included in an EAS upload while excluding local caches and .env files. For CI, create EAS file environment variables GOOGLE_SERVICES_JSON and GOOGLE_SERVICE_INFO_PLIST instead; app.config.js also supports their generated file paths. Keep the chosen app IDs consistent across EAS environments.

For an Android APK that runs independently of Metro:

   npx eas-cli@latest build --platform android --profile preview

For store builds:

   npx eas-cli@latest build --platform all --profile production

Building/signing/submitting uses your own Expo/Apple/Google accounts and is not performed automatically by this task.

## 7. Test notifications step by step

1. Open the installed Android/iOS app, sign in as a customer and grant notification permission.
2. Tap the bell and confirm it says notifications are enabled. If permission was denied, use Notification settings, enable permission, and return to the app.
3. Open the admin panel (web is fine) > Promotions & Coupons.
4. Select Selected customers and search for the test customer. It should say App notifications registered.
5. Enter a short title/message and send a notification. The campaign moves from queued to sending to completed/partial/failed.
6. Check the phone with the app in foreground, background and closed. Tap the notification: it should open the customer's inbox.
7. Select ONE test customer, create a coupon, choose its percentage/fixed/free-delivery discount, minimum spend and expiry, then create & attach it and send.
8. On that customer account, tap Use coupon: the cart code is prefilled. Apply it and place a qualifying order.
9. Sign in as a different customer and try that private code: the backend must reject it. For a public campaign coupon, choose All app users before creating the coupon.
10. Sign out while online, refresh the admin recipient list and verify that device is no longer registered. A customer's other signed-in devices remain eligible. If logout cannot reach the server, remote cleanup cannot be guaranteed until the registration expires or that device reconnects; do not rely on offline logout to revoke an already queued OS notification.

FCM accepted means Google accepted that token's message. It does not prove display, delivery or reading. Phone permission, APNs setup, OS battery restrictions, network availability and force-stop state can affect display. Notifications already handed to FCM/OS cannot be recalled by logging out.

## 8. Troubleshooting

- Firebase not configured: set the backend credential environment variable, verify the file path from Backend and restart the API.
- No eligible recipients: install a native build, sign in as a customer, allow notifications and return to the app. Refresh the admin list.
- No active push device / Inbox only: the customer can still receive an in-app record when individually selected, but has no currently registered native device.
- iOS no push: verify bundle ID, .plist, Apple App ID push capability, APNs key/Team ID/Key ID, provisioning profile and physical device; rebuild.
- Android no push: verify google-services.json package, notification permission and Deals & coupons notification channel; rebuild if the config changed.
- SENDER_ID_MISMATCH / mismatched-credential: backend service account and app files must belong to the same Firebase project. Reinstall the app to obtain a fresh token after changing projects.
- partial: some tokens were rejected. Invalid/uninstalled tokens are removed; other failures remain visible in counts.
- failed after restart: delivery may have partially happened. Inspect counts before composing another campaign. A request ID prevents accidental duplicate submission; restarting does not replay uncertain sends.
- Long-running campaigns: this initial worker is designed for ONE backend process. Before running multiple replicas or large campaigns, replace the in-process interval with a shared job queue and per-recipient delivery leases. A second process must not mark another process's live campaign as interrupted.

## Checks

   cd Backend
   npm run test:notifications

Tests use database/provider stubs; they do not contact Firebase or send actual notifications. Frontend TypeScript, targeted lint, Expo config resolution and bundle checks are separate from a signed Android/iOS build and physical-device delivery testing.

## Official references

- Expo SDK 58 notifications: https://docs.expo.dev/versions/v58.0.0/sdk/notifications/
- React Native Firebase Expo setup: https://rnfirebase.io/#expo
- Firebase Admin SDK sends: https://firebase.google.com/docs/cloud-messaging/send/admin-sdk
- iOS/APNs setup: https://rnfirebase.io/messaging/usage/ios-setup
