import { ShieldCheck } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Screen, ScreenHeader, Tag, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export type AuthScaffoldProps = {
  headerTitle: string;
  onBack?: () => void;
  tag: string;
  heading: string;
  intro: string;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * Shared chrome for the auth stack: fixed page header, scrollable form body and
 * a keyboard-safe layout. Copy and spacing follow the Figma auth frames.
 */
export function AuthScaffold({
  headerTitle,
  onBack,
  tag,
  heading,
  intro,
  children,
  footer,
}: AuthScaffoldProps) {
  const { colors, sizes } = useTheme();

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title={headerTitle}
        onBack={onBack}
        backLabel="Go back"
        right={
          <View style={styles.headerIcon}>
            <ShieldCheck size={22} color={colors.brandAccent} strokeWidth={1.8} />
          </View>
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingHorizontal: sizes.screenPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never">
          <View style={styles.introBlock}>
            <Tag label={tag} tone="accent" />
            <View style={styles.introCopy}>
              <Text variant="h1">{heading}</Text>
              <Text variant="body" color="textSecondary">
                {intro}
              </Text>
            </View>
          </View>

          {children}

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 24,
  },
  headerIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introBlock: {
    gap: 12,
  },
  introCopy: {
    gap: 8,
  },
  footer: {
    gap: 12,
    marginTop: 'auto',
    paddingTop: 8,
  },
});
