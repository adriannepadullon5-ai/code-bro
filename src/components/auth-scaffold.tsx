import { ShieldCheck } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { KeyboardScreen, ScreenHeader, Tag, Text } from '@/components/ui';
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
    <KeyboardScreen
      edges={['top', 'left', 'right', 'bottom']}
      header={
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
      }
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: sizes.screenPadding },
      ]}>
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
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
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
