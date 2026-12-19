# BLACK camera and publishing

The `/create` route is a dedicated publishing page. It supports text, up to four images, client-side compression through the existing upload helper, preview/removal, direct camera capture through `getUserMedia`, and a file-input capture fallback for mobile browsers/WebViews.

Camera access is requested only after the user taps **Use camera**. If permission is denied or the browser does not support `getUserMedia`, the app falls back to the device photo/camera picker. Camera tracks are stopped when the page is closed or the component unmounts.

## Native permission declarations

The generated native projects are intentionally not committed in this repository. After generating them:

- Android: ensure `android.permission.CAMERA` is present in `android/app/src/main/AndroidManifest.xml`.
- iOS: add `NSCameraUsageDescription` to the app's `Info.plist`, with a clear explanation such as: `BLACK uses the camera when you choose to capture a photo for a post.`

The browser/WebView must be served from a secure origin (HTTPS in production) for camera APIs to work. Test camera permission, denial, photo capture, gallery selection and upload on physical Android and iOS devices.
