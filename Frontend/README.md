# Zaykora mobile app

Expo SDK 58 / React Native app for Android and iOS. Native Google sign-in uses Google Auth Platform clients directly; Firebase handles push notifications.

## Setup

1. Run `npm ci` in this directory.
2. Copy `.env.example` to `.env`; configure the API URL and public OAuth client IDs.
3. Supply your own Firebase Android `google-services.json` and iOS `GoogleService-Info.plist` in this directory (both ignored by Git).
4. Set EAS project ownership and public profile env values for your account when reusing the project. Never place secret/service-account keys in EAS profile env or EXPO_PUBLIC variables.
5. Run `npx expo start`. Expo Go can preview supported screens; native Google login and remote push require an installed compatible build.

## Checks and Android APK

Run `npm test`, `npm run typecheck` and `npm run lint -- --quiet`.
Build a phone-testing APK with `npx eas-cli@latest build --platform android --profile preview`.
Register the actual signing certificate SHA-1 in your Android OAuth client.
Native config plugins retain notification manifest overrides and scoped Stripe optional-Issuing compatibility rules for release builds.

Configure Google OAuth client IDs, Firebase client files and backend provider credentials for your deployment. Stripe sandbox mode uses test cards only.
