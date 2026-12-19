import { BrandMark } from '@/components/BrandMark';

export function SplashScreenPage() {
  return (
    <main className="black-native-splash" role="status" aria-live="polite" aria-label="Loading BLACK">
      <div className="black-native-splash-content">
        <BrandMark className="black-native-splash-mark" />
        <span className="black-native-splash-wordmark">BLACK</span>
        <p>Preparing your space</p>
        <div className="black-native-splash-progress" aria-hidden="true"><i /></div>
      </div>
    </main>
  );
}
