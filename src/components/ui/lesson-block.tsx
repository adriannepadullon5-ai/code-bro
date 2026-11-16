import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type Palette } from '@/theme';

import { CodeBlock } from './code-block';
import { Text } from './text';
import type { CodeLanguage, LessonBlock } from '@/types';

export type LessonBlockViewProps = {
  block: LessonBlock | { type: string };
  style?: StyleProp<ViewStyle>;
};

type CalloutVisual = {
  icon: LucideIcon;
  iconColor: string;
  iconBackground: string;
  titleColor: string;
  textColor: string;
};

const calloutVisuals: Record<string, CalloutVisual> = {
  info: {
    icon: Info,
    iconColor: 'info',
    iconBackground: 'infoSoft',
    titleColor: 'info',
    textColor: 'textPrimary',
  },
  success: {
    icon: CircleCheck,
    iconColor: 'success',
    iconBackground: 'successSoft',
    titleColor: 'success',
    textColor: 'textPrimary',
  },
  warning: {
    icon: TriangleAlert,
    iconColor: 'warning',
    iconBackground: 'warningSoft',
    titleColor: 'warning',
    textColor: 'textPrimary',
  },
  danger: {
    icon: CircleAlert,
    iconColor: 'danger',
    iconBackground: 'dangerSoft',
    titleColor: 'danger',
    textColor: 'textPrimary',
  },
};

function calloutVisual(tone: string, colors: Palette): CalloutVisual {
  const fallback = calloutVisuals.info;
  const visual = calloutVisuals[tone] ?? fallback;
  const resolve = (key: 'iconColor' | 'iconBackground' | 'titleColor' | 'textColor'): string => {
    const token = visual[key];
    const palette = colors as unknown as Record<string, string>;
    return palette[token] ?? palette.textSecondary;
  };
  return { ...visual, iconColor: resolve('iconColor'), iconBackground: resolve('iconBackground'), titleColor: resolve('titleColor'), textColor: resolve('textColor') };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function LessonBlockView({ block, style }: LessonBlockViewProps) {
  const { colors } = useTheme();
  const content = block as unknown as Record<string, unknown>;
  const type = typeof content.type === 'string' ? content.type : 'unknown';

  if (type === 'heading') {
    const text = asString(content.text) ?? '';
    return (
      <Text variant="h3" style={[styles.heading, style]} accessibilityLabel={text}>
        {text}
      </Text>
    );
  }

  if (type === 'paragraph') {
    const text = asString(content.text) ?? '';
    return <Text variant="body" style={[styles.paragraph, style]}>{text}</Text>;
  }

  if (type === 'code') {
    const language = (asString(content.language) ?? 'text') as CodeLanguage;
    const code = asString(content.code) ?? '';
    const caption = asString(content.caption);
    return <CodeBlock code={code} language={language} caption={caption} style={style} />;
  }

  if (type === 'callout') {
    const tone = typeof content.tone === 'string' ? content.tone : 'info';
    const visual = calloutVisual(tone, colors);
    const Icon = visual.icon;
    const title = asString(content.title) ?? '';
    const textValue = asString(content.text) ?? '';
    return (
      <View style={[styles.callout, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
        <View style={[styles.calloutIcon, { backgroundColor: visual.iconBackground }]}>
          <Icon size={18} color={visual.iconColor} strokeWidth={1.9} />
        </View>
        <View style={styles.calloutCopy}>
          <Text variant="subtitle" style={{ color: visual.titleColor }}>{title}</Text>
          <Text variant="bodySmall" color="textSecondary" style={styles.calloutText}>
            {textValue}
          </Text>
        </View>
      </View>
    );
  }

  if (type === 'list') {
    const items = Array.isArray(content.items)
      ? content.items.filter((item): item is string => typeof item === 'string')
      : [];
    const ordered = content.ordered === true;
    return (
      <View style={[styles.list, style]}>
        {items.map((item, index) => (
          <View key={`${index}-${item}`} style={styles.listRow}>
            <View style={[styles.listMarker, { borderColor: colors.borderStrong }]}>
              <Text variant="label" style={{ color: colors.brandPrimary }}>
                {ordered ? String(index + 1) : '•'}
              </Text>
            </View>
            <Text variant="bodySmall" color="textPrimary" style={styles.listItem}>
              {item}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={[styles.unsupported, style]}>
      <Text variant="bodySmall" color="textSecondary">
        This part of the lesson isn’t available yet.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    marginTop: 20,
    marginBottom: 8,
  },
  paragraph: {
    marginTop: 8,
  },
  callout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 12,
  },
  calloutIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calloutCopy: {
    flex: 1,
    gap: 4,
  },
  calloutText: {
    marginTop: 2,
  },
  list: {
    marginTop: 8,
    gap: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  listMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  listItem: {
    flex: 1,
  },
  unsupported: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(100,116,139,0.08)',
  },
});
