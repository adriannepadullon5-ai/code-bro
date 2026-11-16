import {
  BookOpen,
  Bug,
  EyeOff,
  Fingerprint,
  Globe,
  GlobeLock,
  KeyRound,
  Layers,
  MailWarning,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

const moduleIcons: Record<string, LucideIcon> = {
  'shield-check': ShieldCheck,
  shield: ShieldCheck,
  'mail-warning': MailWarning,
  'key-round': KeyRound,
  'globe-lock': GlobeLock,
  'eye-off': EyeOff,
  terminal: BookOpen,
  fingerprint: Fingerprint,
  bug: Bug,
  globe: Globe,
  layers: Layers,
  'book-open': BookOpen,
};

export function moduleIcon(name: string): LucideIcon {
  return moduleIcons[name] ?? ShieldCheck;
}

export type ModuleIconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function ModuleIcon({ name, size = 22, color, style }: ModuleIconProps) {
  const { colors } = useTheme();
  const Icon = moduleIcons[name] ?? moduleIcons['shield-check'];
  return (
    <View style={style}>
      <Icon size={size} color={color ?? colors.textPrimary} strokeWidth={1.8} />
    </View>
  );
}
