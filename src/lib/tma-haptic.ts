/**
 * Telegram Mini App (TMA) Haptic Feedback Utility
 * Triggers native haptic vibrations on iOS and Android devices inside Telegram.
 * Fails safely (no-op) when running in regular desktop/mobile web browsers.
 */

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        HapticFeedback?: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
          notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
          selectionChanged: () => void;
        };
      };
    };
  }
}

export type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'error';

export function triggerHaptic(type: HapticType = 'light') {
  if (typeof window === 'undefined') return;

  const haptic = window.Telegram?.WebApp?.HapticFeedback;
  if (!haptic) return;

  try {
    switch (type) {
      case 'light':
      case 'medium':
      case 'heavy':
        haptic.impactOccurred(type);
        break;
      case 'selection':
        haptic.selectionChanged();
        break;
      case 'success':
      case 'error':
        haptic.notificationOccurred(type);
        break;
    }
  } catch {
    // Suppress haptic errors on unsupported TMA client versions
  }
}
