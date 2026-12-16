import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import type { Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Screen } from './screen';

type Measurable = {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};

type KeyboardScrollContextValue = {
  scrollToInput: (input: RefObject<Measurable | null>) => void;
};

const KeyboardScrollContext = createContext<KeyboardScrollContextValue | null>(null);

const TOP_MARGIN = 16;
const BOTTOM_MARGIN = 32;

export type KeyboardScreenProps = {
  children: ReactNode;
  /** Fixed chrome above the scrollable body, for example a ScreenHeader. */
  header?: ReactNode;
  edges?: Edge[];
  wide?: boolean;
  padded?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
  keyboardDismissMode?: ScrollViewProps['keyboardDismissMode'];
  refreshControl?: ScrollViewProps['refreshControl'];
  /** Extra offset when a header lives outside this wrapper. */
  headerHeight?: number;
};

/**
 * Screen shell for any view containing a TextInput.
 *
 * Android runs edge-to-edge, so the window no longer resizes when the keyboard
 * opens. KeyboardAvoidingView therefore needs `behavior="padding"` on Android
 * as well as iOS. The scroll view measures the focused input and moves it above
 * the keyboard, including multiline code editors.
 */
export function KeyboardScreen({
  children,
  header,
  edges,
  wide = false,
  padded = false,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
  keyboardDismissMode = 'on-drag',
  refreshControl,
  headerHeight = 0,
}: KeyboardScreenProps) {
  const { colors } = useTheme();
  const containerRef = useRef<ViewInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);
  const lastInput = useRef<RefObject<Measurable | null> | null>(null);

  // Fallback until the view is measured. measureInWindow below captures the
  // real distance from the window top, which includes safe-area insets and any
  // header rendered above this wrapper.
  const [keyboardVerticalOffset, setKeyboardVerticalOffset] = useState(headerHeight);

  const scrollToInput = useCallback((input: RefObject<Measurable | null>) => {
    lastInput.current = input;
    const target = input.current;
    const scrollView = scrollRef.current;
    if (!target || !scrollView) return;

    target.measureInWindow((_x, y, _width, height) => {
      scrollView.measureInWindow((_sx, scrollViewY, _sw, scrollViewHeight) => {
        const relativeY = y - scrollViewY + scrollY.current;
        const relativeBottom = relativeY + height + BOTTOM_MARGIN;
        const viewportBottom = scrollY.current + (viewportHeight.current || scrollViewHeight);

        if (relativeY < scrollY.current + TOP_MARGIN) {
          scrollView.scrollTo({
            y: Math.max(0, relativeY - TOP_MARGIN),
            animated: true,
          });
          return;
        }

        if (relativeBottom > viewportBottom) {
          scrollView.scrollTo({
            y: Math.max(0, relativeBottom - (viewportHeight.current || scrollViewHeight)),
            animated: true,
          });
        }
      });
    });
  }, []);

  // Re-run the measurement after KeyboardAvoidingView has applied its padding,
  // because the visible viewport shrinks once the keyboard is on screen.
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;

    const show = Keyboard.addListener('keyboardDidShow', () => {
      const input = lastInput.current;
      if (!input) return;
      setTimeout(() => scrollToInput(input), 50);
    });

    return () => show.remove();
  }, [scrollToInput]);

  const handleAvoidLayout = useCallback(() => {
    containerRef.current?.measureInWindow((_x, y) => {
      setKeyboardVerticalOffset((current) => (Math.abs(current - y) > 0.5 ? y : current));
    });
  }, []);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
  }, []);

  const handleViewportLayout = useCallback(
    (event: { nativeEvent: { layout: { height: number } } }) => {
      viewportHeight.current = event.nativeEvent.layout.height;
    },
    [],
  );

  return (
    <Screen edges={edges} wide={wide} padded={padded}>
      <View
        ref={containerRef}
        onLayout={handleAvoidLayout}
        style={[styles.flex, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView
          behavior="padding"
          keyboardVerticalOffset={keyboardVerticalOffset}
          style={styles.flex}>
          {header}
          <KeyboardScrollContext.Provider value={{ scrollToInput }}>
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                contentContainerStyle,
                { paddingBottom: 32 + BOTTOM_MARGIN },
              ]}
              keyboardShouldPersistTaps={keyboardShouldPersistTaps}
              keyboardDismissMode={keyboardDismissMode}
              refreshControl={refreshControl}
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
              onScroll={handleScroll}
              scrollEventThrottle={16}
              onLayout={handleViewportLayout}>
              {children}
            </ScrollView>
          </KeyboardScrollContext.Provider>
        </KeyboardAvoidingView>
      </View>
    </Screen>
  );
}

/**
 * Gives a TextInput the ref and focus handler needed to scroll itself above the
 * keyboard. Safe to call outside a KeyboardScreen: focus handling becomes a
 * no-op when no provider is present.
 */
export function useKeyboardAwareInput<T extends Measurable>() {
  const context = useContext(KeyboardScrollContext);
  const ref = useRef<T>(null);

  const onFocus = useCallback(() => {
    context?.scrollToInput(ref);
  }, [context]);

  return { ref, onFocus };
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
