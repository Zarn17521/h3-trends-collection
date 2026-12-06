# H3 Trends Collection

A cross-platform fashion shopping app starter for Android and iOS, built with Expo + React Native.

## Brand direction
- Brand: H3 Trends Collection
- Tagline: YOUR STYLE · YOUR TREND
- Style: premium minimal, warm ivory, charcoal and muted gold
- Currency: Myanmar Kyat (MMK)
- Catalog examples: Sis Burma, NRF and regular clothing

## Current prototype features
- Burmese-first storefront UI
- Home screen, category filters and product search
- Product cards and product detail/size selection
- Shopping bag with quantity controls
- Checkout form preview with KPay, WavePay and Cash on Delivery choices
- Demo products and illustrative MMK prices

## Run locally
1. Install Node.js LTS.
2. Run `npm install`.
3. Run `npx expo start`.
4. Open the QR code using Expo Go, or use an Android/iOS simulator.

## Important before launch
This repository currently contains a frontend prototype. Product data, user accounts, order persistence, stock management, payment verification and push notifications are not connected yet.

Do not collect real payments in the prototype. For production, configure a secured backend (for example Supabase), owner-controlled merchant payment details, order records, image storage, privacy policy and customer support details. KPay/WavePay should only be marked paid after the shop verifies the transfer or integrates an approved merchant API. Never store payment PINs or OTPs.

## Build
Use EAS Build after configuring the Expo account and app signing credentials:
- `npx eas-cli build --platform android`
- `npx eas-cli build --platform ios`

The iOS build requires Apple Developer signing access. Android APK/AAB and iOS IPA distribution depend on the relevant platform accounts and certificates.
