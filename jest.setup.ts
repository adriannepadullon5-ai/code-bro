import { jest } from '@jest/globals';

// Test-only fixture values for the opt-in demo backend. These are not secrets
// and are never used in app builds.
process.env.EXPO_PUBLIC_BACKEND_MODE ??= 'demo';
process.env.EXPO_PUBLIC_DEMO_EMAIL ??= 'demo@example.test';
process.env.EXPO_PUBLIC_DEMO_PASSWORD ??= 'demo-password-test';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => {
  const mock = require('react-native-safe-area-context/jest/mock');
  // The package's jest mock is a default export; expose it as named exports so
  // screens can import SafeAreaView/SafeAreaProvider normally.
  return mock.default ?? mock;
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));

// Lightweight Reanimated stand-in: real worklets need the native module, which
// is not available under Jest. Components keep their testIDs and accessibility
// props so behaviour tests remain meaningful.
jest.mock('react-native-reanimated', () => {
  const reactNative = jest.requireActual('react-native') as typeof import('react-native');
  const layoutAnimation = {
    duration: () => layoutAnimation,
    delay: () => layoutAnimation,
    easing: () => layoutAnimation,
    springify: () => layoutAnimation,
    damping: () => layoutAnimation,
    stiffness: () => layoutAnimation,
    withInitialValues: () => layoutAnimation,
  };
  const chainableAnimation = () => layoutAnimation;

  return {
    __esModule: true,
    default: {
      View: reactNative.View,
      Text: reactNative.Text,
      ScrollView: reactNative.ScrollView,
      Image: reactNative.Image,
      FlatList: reactNative.FlatList,
      createAnimatedComponent: (component: unknown) => component,
    },
    useSharedValue: <Value,>(initial: Value) => ({ value: initial }),
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useAnimatedProps: (factory: () => unknown) => factory(),
    useDerivedValue: (factory: () => unknown) => ({ value: factory() }),
    useAnimatedReaction: jest.fn(),
    useFrameCallback: () => ({ setActive: jest.fn(), isActive: false }),
    useReducedMotion: () => false,
    withTiming: (value: unknown) => value,
    withSpring: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    withDelay: (_delay: number, value: unknown) => value,
    cancelAnimation: jest.fn(),
    runOnJS: (callback: (...args: unknown[]) => void) => callback,
    Easing: {
      linear: (value: unknown) => value,
      ease: (value: unknown) => value,
      inOut: (value: unknown) => value,
    },
    FadeIn: chainableAnimation,
    FadeInDown: chainableAnimation,
    FadeInUp: chainableAnimation,
    ZoomIn: chainableAnimation,
  };
});
