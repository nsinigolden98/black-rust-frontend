# BLACK push notifications

The native app obtains an FCM registration token through Capacitor Push Notifications and sends it to `POST /v1/notifications/devices`. The Rust backend encrypts and stores device tokens and dispatches notifications through its background worker. The client disables registered devices through `DELETE /v1/notifications/devices` when the user signs out or disables push.

Configure Firebase Cloud Messaging for Android and APNs through Firebase for iOS. Keep Firebase service-account credentials on the backend only. Never put service-account keys in `VITE_` variables or commit them to this frontend repository.

The frontend does not directly send push messages. It only registers the device and handles notification taps by navigating to the appropriate BLACK screen.
