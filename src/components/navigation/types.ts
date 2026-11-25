import type { Profile } from '@/types';

export type NavProfile = Pick<Profile, 'displayName' | 'nickname' | 'level' | 'xp'> | null;
