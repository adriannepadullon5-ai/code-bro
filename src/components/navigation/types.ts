import type { Profile } from '@/types';

export type NavProfile = Pick<Profile, 'displayName' | 'level' | 'xp'> | null;
