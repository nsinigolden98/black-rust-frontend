# Android build

Use the local Rust API host address in `VITE_API_URL`. Android emulator uses `http://10.0.2.2:8080`; a physical phone uses the development computer's LAN IP and requires backend CORS/network access. The API must be reachable from the device.

Run `npm ci`, `npm run build`, `npx cap sync android`, then open the Android project with `npx cap open android`. Configure Firebase Cloud Messaging and Android notification permissions for push. Never include backend credentials in the app bundle.
