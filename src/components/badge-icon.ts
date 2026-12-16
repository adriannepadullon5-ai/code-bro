import {
  Award,
  Bug,
  BugOff,
  CodeXml,
  Crosshair,
  Flame,
  Footprints,
  Layers,
  MailCheck,
  ShieldCheck,
  Smartphone,
  Users,
  type LucideIcon,
} from 'lucide-react-native';

import type { Badge } from '@/types';

const badgeIcons: Record<string, LucideIcon> = {
  'badge-first-lesson': Footprints,
  'badge-phish-spotter': MailCheck,
  'badge-streak-7': Flame,
  'badge-quiz-ace': Award,
  'badge-module-master': Layers,
  'badge-first-catch': Crosshair,
  'badge-code-starter': CodeXml,
  'badge-bug-squasher': Bug,
  'badge-social-spotter': Users,
  'badge-device-defender': Smartphone,
  'badge-clean-machine': BugOff,
  users: Users,
  smartphone: Smartphone,
  'bug-off': BugOff,
};

export function badgeIcon(badge: Pick<Badge, 'id' | 'icon'>): LucideIcon {
  return badgeIcons[badge.id] ?? badgeIcons[badge.icon] ?? ShieldCheck;
}
