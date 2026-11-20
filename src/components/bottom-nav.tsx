import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BookOpen, House, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './ui/text';

const ICONS: Record<string, LucideIcon> = {
  home: House,
  learn: BookOpen,
  challenges: ShieldCheck,
  profile: UserRound,
};

export function BottomNav({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors, sizes, fonts } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        Platform.OS === 'web' ? styles.webBar : null,
        {
          height: sizes.tabBar + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.navBackground,
          borderTopColor: colors.border,
        },
      ]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const options = descriptors[route.key]?.options ?? {};
        const label = typeof options.title === 'string' ? options.title : route.name;
        const Icon = ICONS[route.name] ?? House;
        const color = focused ? colors.navActive : colors.navInactive;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={styles.item}>
            <Icon size={sizes.tabIcon} color={color} strokeWidth={focused ? 2.2 : 1.8} />
            <Text
              variant="micro"
              style={{
                color,
                fontFamily: focused ? fonts.semibold : fonts.regular,
                fontSize: 10,
                lineHeight: 14,
              }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  webBar: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
