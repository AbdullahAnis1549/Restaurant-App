# In-app portfolio payments (Android and iOS)

Zaykora now uses Stripe's native PaymentSheet for card payments. The card form opens inside the mobile app with dark/gold styling. Browser preview does not offer native card payment; cash on delivery remains available there. The old hosted checkout routes remain only for compatibility with earlier payment returns. New mobile checkout and order retries use PaymentSheet.

## Configuration

Backend/.env contains STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY from the same Stripe test account. STRIPE_CURRENCY is pkr. A publishable key was previously in the currency field; it has been moved to STRIPE_PUBLISHABLE_KEY. The app receives only the publishable key and the authenticated order's client secret. No secret API key is shipped to the app and no raw card number/CVC passes through this backend or app storage.

Restart the backend after changing environment settings. Restart Expo after installing the native SDK. No APK/IPA build has been started. A compatible Expo Go can include Stripe; existing custom development apps need rebuilding if they do not include the installed Stripe native SDK. Actual Android/iOS PaymentSheet display and bank-return behavior must be tested on a device when ready. Browser device emulation cannot render PaymentSheet.

## Portfolio test flow

1. Use the same reachable backend URL already configured in Frontend/.env.
2. Sign in on Android or iOS, add items, and choose card payment.
3. Tap Pay securely. Enter 4242 4242 4242 4242 in PaymentSheet, a future expiry such as 12/30, and CVC 123. These are Stripe test values, not a real charge.
4. On successful Stripe payment, the backend checks the current payment reference, amount, currency, ownership and succeeded status. It then marks the order Paid/Confirmed and creates an admin notification. The app fetches the verified order before showing the receipt. Repeated confirmation does not create a duplicate notification.
5. Cancel or decline keeps the cart saved and order unpaid. Resume secure payment in Orders reuses the same intent. A processing payment is not replaced. Returning after an interrupted confirmation verifies the successful intent instead of charging again.
6. Old open hosted sessions are expired before native payment starts, so a previous browser link is not left open alongside a new native intent.

The native payment panel uses Stripe's standard test-mode indicators. 3D Secure or bank authentication can open an authentication flow when required. No Apple Pay or Google Pay is configured; the integration collects cards.

## Webhook for confirmation when the app is closed

STRIPE_WEBHOOK_SECRET is still required for automatic background fulfillment. The app can confirm after successful PaymentSheet completion without a webhook, but a signed webhook handles users closing the app before confirmation.

Configure a destination for https://YOUR_API_DOMAIN/api/payment/webhook in Stripe Dashboard/Workbench. Subscribe to payment_intent.succeeded. Keep checkout.session.completed and checkout.session.async_payment_succeeded enabled if earlier hosted sessions are still in use. Copy the destination signing secret (whsec_...) to Backend/.env as STRIPE_WEBHOOK_SECRET, then restart the backend. Do not use the API secret key for this setting.

Locally, use Stripe CLI: stripe listen --forward-to localhost:5000/api/payment/webhook. Use the signing secret from that local listener. Keep the listener running while testing.

A payment received after cancellation does not reopen order fulfillment; admin gets a review notification. Automatic refunds are not implemented.

## Live client handoff later

Test mode is intentional for this personal portfolio. For a real client, activate the client's eligible Stripe account, configure its matching live secret/publishable keys and live webhook secret, use production HTTPS API settings, and complete device and payment checks. Changing only a dashboard toggle does not switch this backend's test keys to live keys.

## Checks

Backend: npm run test:payments
Frontend: npm run test:mobile-payment and npm run test:auth-flows
Frontend: npx tsc --noEmit and npx expo lint

A real Stripe test-mode Visa simulation returned succeeded through the new controller and backend verification changed an in-memory diagnostic order to Paid/Confirmed. No real charge, database write or email occurred.

Automated controller tests use database/provider stubs; native service tests mock the SDK and check verification, cancellation, account changes and duplicate sheets. These do not replace device testing. No native app build has been created.

Official references:
https://docs.expo.dev/versions/v58.0.0/sdk/stripe/
https://docs.stripe.com/payments/mobile/accept-payment?platform=react-native&type=payment
https://docs.stripe.com/testing
https://docs.stripe.com/webhooks
