# Zaykora Restaurant Mobile App

React Native / Expo restaurant app with an Express and MongoDB backend.

## Features

- Customer menu, categories, customisable dishes, cart and favourites with account sync.
- Password login/reset, direct Google OAuth for Android/iOS, optional authenticator MFA.
- Server-priced checkout, delivery rules, coupons, pickup and Stripe sandbox payments.
- Customer/admin chat, notification inbox and targeted Firebase promotional pushes.
- Admin management for dishes, categories, orders, branding and delivery settings.
- Image delivery optimisation, authenticated APIs, admin permissions and private response filtering.

## Repository layout

- `Frontend/`: Expo mobile app, native plugins and frontend regression tests.
- `Backend/`: API, database models, integrations, diagnostic scripts and backend tests.
- `.github/workflows/verify.yml`: backend/frontend tests, typecheck, lint and secret-pattern scan.

## Local setup

Use Node.js 24. Install each app with `npm ci --prefix Backend` and `npm ci --prefix Frontend`.
Copy each application's `.env.example` into a private `.env` and configure your own credentials.
Start the API with `npm run dev --prefix Backend` and Metro from Frontend with `npx expo start`.
See [backend setup](Backend/README.md), [mobile setup](Frontend/README.md), [Google OAuth](GOOGLE_SIGN_IN_SETUP.md), [push notifications](FIREBASE_NOTIFICATIONS_SETUP.md), and [payments](PAYMENT_FLOW_SETUP.md).

## Verification

Run `node scripts/verify-project.cjs` after installing both apps. Individual checks are in each package.json.
Live diagnostic scripts are explicit opt-in commands; review their comments before running against a database.
Native Google login, Firebase remote push and PaymentSheet need a suitable installed app build.

## Configuration and publishing

Backend hosting root directory: `Backend`. Runtime database initialization supports the Vercel app entrypoint.
Standalone hosting also starts the socket server and campaign worker; confirm realtime transport support with the chosen host.
The app includes EAS development, preview APK and production profiles. Public Expo project/OAuth IDs in build configuration are identifiers, not private credentials; use your own project when reusing this code.
Stripe defaults to test mode. Do not use real card details in the portfolio demo.

## Confidential files

Real environment files, Firebase service-account/client files, signing credentials, database backups, dependency folders, APK/IPA outputs and local diagnostic reports are ignored.
Only sanitized env templates belong in Git. Put backend secrets in hosting environment variables, never in the app bundle.
