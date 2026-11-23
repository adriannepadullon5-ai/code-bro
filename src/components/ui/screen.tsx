import type { ReactNode } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  /** Skip the phone-width web column for console layouts that need real width. */
  wide?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
};

const DEFAULT_EDGES: Edge[] = ['top', 'left', 'right'];

export function Screen({
  children,
  scroll = false,
  padded = false,
  edges = DEFAULT_EDGES,
  wide = false,
  contentContainerStyle,
  style,
  keyboardShouldPersistTaps = 'handled',
}: ScreenProps) {
  const { colors, sizes } = useTheme();

  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: colors.background }]}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            Platform.OS === 'web' && !wide ? styles.webContent : null,
            padded ? { paddingHorizontal: sizes.screenPadding } : null,
            contentContainerStyle,
            style,
          ]}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never">
          {children}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.flex,
            Platform.OS === 'web' && !wide ? styles.webContent : null,
            padded ? { paddingHorizontal: sizes.screenPadding } : null,
            style,
          ]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  // On wide web viewports, keep the app at a phone-like column so screens
  // match the mobile layouts that were designed for ~390px.
  webContent: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
});
