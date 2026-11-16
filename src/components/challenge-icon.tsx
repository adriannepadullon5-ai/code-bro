import {
  Fingerprint,
  GlobeLock,
  KeyRound,
  MailWarning,
  ShieldCheck,
  Users,
  Wifi,
  type LucideIcon,
} from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import type { ChallengeCategory } from '@/types';

const challengeIcons: Record<ChallengeCategory, LucideIcon> = {
  phishing: MailWarning,
  passwords: KeyRound,
  web: GlobeLock,
  network: Wifi,
  forensics: Fingerprint,
  social: Users,
};

export type ChallengeIconProps = {
  category: ChallengeCategory;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function ChallengeIcon({ category, size = 22, color, style }: ChallengeIconProps) {
  const { colors } = useTheme();
  const Icon = challengeIcons[category] ?? ShieldCheck;
  return (
    <View style={style}>
      <Icon size={size} color={color ?? colors.textPrimary} strokeWidth={1.8} />
    </View>
  );
}
