import { ArrowLeft, Menu } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { isDemoMode } from '@/services/env';
import { useTheme } from '@/theme';

import { BrandBadge } from '../brand';
import { DemoModeBadge } from '../demo-mode-badge';
import { useNavChrome } from '../navigation/nav-chrome-context';
import { IconButton } from './icon-button';
import { Text } from './text';

export type ScreenHeaderProps = {
  title?: string;
  onBack?: () => void;
  left?: ReactNode;
  right?: ReactNode;
  backLabel?: string;
};

export function ScreenHeader({ title, onBack, left, right, backLabel = 'Go back' }: ScreenHeaderProps) {
  const { colors, sizes } = useTheme();
  const navChrome = useNavChrome();

  const leftControl = left ?? (
    onBack ? (
      <IconButton icon={ArrowLeft} label={backLabel} onPress={onBack} />
    ) : navChrome ? (
      <IconButton
        icon={Menu}
        label="Open navigation menu"
        testID="nav-hamburger"
        onPress={navChrome.openDrawer}
      />
    ) : (
      <BrandBadge />
    )
  );

  return (
    <View
      style={[
        styles.header,
        {
          height: sizes.headerHeight,
          paddingHorizontal: sizes.headerPadding,
          borderBottomColor: colors.border,
        },
      ]}>
      <View style={styles.slot}>
        {leftControl}
      </View>
      <Text variant="title" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      {isDemoMode ? <DemoModeBadge /> : null}
      <View style={[styles.slot, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  slot: {
    width: 44,
    alignItems: 'flex-start',
  },
  right: {
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
  },
});
