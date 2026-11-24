import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Bell,
  ChevronRight,
  Moon,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { Alert, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  Input,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
  type SegmentedOption,
} from '@/components/ui';
import { useRequestAccountDeletion } from '@/hooks/use-gamification';
import { gamificationKeys } from '@/lib/query-keys';
import { backendMode, getBackend } from '@/services/backend';
import { queryClient } from '@/services/query-client';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { useTheme } from '@/theme';
import type { ThemePreference } from '@/types';

const THEME_OPTIONS: SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'System', icon: Smartphone },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

function SwitchRow({
  icon: Icon,
  label,
  description,
  value,
  onValueChange,
  testID,
}: {
  icon: LucideIcon;
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.switchRow}>
      <View style={[styles.iconCircle, { backgroundColor: colors.surfaceSecondary }]}>
        <Icon size={18} color={colors.textPrimary} strokeWidth={1.8} />
      </View>
      <View style={styles.switchCopy}>
        <Text variant="bodyMedium">{label}</Text>
        <Text variant="caption" color="textSecondary">
          {description}
        </Text>
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.borderStrong, true: colors.brandPrimary }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text variant="bodySmall" color="textSecondary">
        {label}
      </Text>
      <Text variant="bodySmallMedium" style={styles.infoValue}>
        {value}
      </Text>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const signOut = useAuthStore((state) => state.signOut);
  const themePreference = useSettingsStore((state) => state.themePreference);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);
  const setThemePreference = useSettingsStore((state) => state.setThemePreference);
  const setNotificationsEnabled = useSettingsStore((state) => state.setNotificationsEnabled);
  const setHapticsEnabled = useSettingsStore((state) => state.setHapticsEnabled);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const refreshProfile = useAuthStore((state) => state.refreshProfile);
  const deleteRequest = useRequestAccountDeletion();
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [savingNickname, setSavingNickname] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [leaderboardVisible, setLeaderboardVisible] = useState(
    profile?.leaderboardVisible !== false,
  );
  const [visibilityError, setVisibilityError] = useState<string | null>(null);

  const version = Constants.expoConfig?.version ?? '0.1.0';
  const deletionRequested = Boolean(profile?.deletionRequestedAt);

  const changeTheme = (preference: ThemePreference) => {
    // The local store applies the theme instantly and persists it; the profile
    // copy keeps the preference available to other devices and admins.
    setThemePreference(preference);
    void updateProfile({ themePreference: preference }).catch(() => {});
  };

  const changeNotifications = (enabled: boolean) => {
    setNotificationsEnabled(enabled);
    void updateProfile({ notificationsEnabled: enabled }).catch(() => {});
  };

  const syncLeaderboard = () => {
    void queryClient.invalidateQueries({ queryKey: gamificationKeys.all });
    void refreshProfile().catch(() => {});
  };

  const saveNickname = async () => {
    setSavingNickname(true);
    try {
      await getBackend().gamification.setNickname(nickname.trim());
      setNicknameError(null);
      syncLeaderboard();
    } catch (error) {
      setNicknameError(error instanceof Error ? error.message : 'Could not save that nickname.');
    } finally {
      setSavingNickname(false);
    }
  };

  const changeVisibility = async (enabled: boolean) => {
    setLeaderboardVisible(enabled);
    try {
      await getBackend().gamification.setLeaderboardVisibility(enabled);
      setVisibilityError(null);
      syncLeaderboard();
    } catch (error) {
      setLeaderboardVisible(!enabled);
      setVisibilityError(error instanceof Error ? error.message : 'Could not update visibility.');
    }
  };

  const requestDeletion = () => {
    const send = () => {
      deleteRequest.mutate(undefined, {
        onSuccess: () => {
          Alert.alert(
            'Request received',
            'Your account is queued for deletion. Support will confirm before anything is erased.',
          );
        },
      });
    };

    const message =
      'This records a deletion request for support. Your account and progress stay available until the request is confirmed.';
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.confirm) {
      if (window.confirm(message)) send();
      return;
    }
    Alert.alert('Request account deletion?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Request deletion', style: 'destructive', onPress: send },
    ]);
  };

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in with the same email and password.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          signOut()
            .then(() => router.replace('/(auth)/welcome'))
            .catch(() => {});
        },
      },
    ]);
  };

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Settings" />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <View style={styles.section}>
          <Text variant="title">Appearance</Text>
          <Text variant="bodySmall" color="textSecondary">
            Choose how CodeBro looks. System follows your device setting.
          </Text>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={themePreference}
            onChange={changeTheme}
            accessibilityLabel="Theme preference"
          />
        </View>

        <View style={styles.section}>
          <Text variant="title">Preferences</Text>
          <Card padded={false}>
            <SwitchRow
              icon={Bell}
              label="Notifications"
              description="Streak reminders and challenge nudges"
              value={notificationsEnabled}
              onValueChange={changeNotifications}
            />
            <Divider />
            <SwitchRow
              icon={Smartphone}
              label="Haptics"
              description="Light feedback on taps"
              value={hapticsEnabled}
              onValueChange={setHapticsEnabled}
            />
          </Card>
        </View>

        {profile?.isAdmin ? (
          <View style={styles.section}>
            <Text variant="title">Admin</Text>
            <Text variant="bodySmall" color="textSecondary">
              Manage learning content, review drafts and handle learner requests.
            </Text>
            <Card padded={false} onPress={() => router.push('/admin')}>
              <View style={styles.adminRow}>
                <View style={[styles.iconCircle, { backgroundColor: colors.brandPrimarySoft }]}>
                  <Shield size={18} color={colors.brandPrimary} strokeWidth={1.8} />
                </View>
                <View style={styles.switchCopy}>
                  <Text variant="bodyMedium">Open admin dashboard</Text>
                  <Text variant="caption" color="textSecondary">
                    Signed in with admin access
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.8} />
              </View>
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="title">Leaderboard profile</Text>
          <Text variant="bodySmall" color="textSecondary">
            Your nickname replaces your display name on the board. Visibility hides you from
            other learners while keeping your own rank available.
          </Text>
          <Card style={styles.aboutCard}>
            <Input
              testID="settings-nickname"
              label="Nickname"
              value={nickname}
              onChangeText={setNickname}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              hint="3–20 letters, numbers, _ or -"
              error={nicknameError ?? undefined}
            />
            <Button
              testID="settings-nickname-save"
              title="Save nickname"
              size="sm"
              variant="secondary"
              onPress={() => {
                void saveNickname();
              }}
              loading={savingNickname}
            />
            <Divider />
            <SwitchRow
              icon={ShieldCheck}
              testID="settings-leaderboard-visible"
              label="Show me on the leaderboard"
              description="Turn off to stay hidden from other learners"
              value={leaderboardVisible}
              onValueChange={(value) => {
                void changeVisibility(value);
              }}
            />
            {visibilityError ? (
              <Text variant="caption" color="danger">
                {visibilityError}
              </Text>
            ) : null}
          </Card>
        </View>

        <View style={styles.section}>
          <Text variant="title">About</Text>
          <Card style={styles.aboutCard}>
            <InfoRow label="Version" value={version} />
            <InfoRow
              label="Backend"
              value={backendMode === 'supabase' ? 'Supabase' : 'Demo (offline)'}
            />
            <InfoRow label="Design" value="Figma · CodeBro" />
          </Card>
        </View>

        <View style={styles.section}>
          <Text variant="title">Account</Text>
          <Card style={styles.aboutCard}>
            <InfoRow label="Signed in as" value={profile?.email ?? '—'} />
            <InfoRow
              label="Skill level"
              value={profile ? profile.skillLevel : '—'}
            />
          </Card>
          <Button title="Sign out" variant="outline" onPress={handleSignOut} />
        </View>

        <View style={styles.section}>
          <Text variant="title">Delete account</Text>
          <Text variant="bodySmall" color="textSecondary">
            {deletionRequested
              ? 'Your deletion request is queued. Support will confirm before any data is erased.'
              : 'Ask support to erase your account and progress. The request is recorded first; nothing is deleted automatically.'}
          </Text>
          {deletionRequested ? (
            <Card style={styles.aboutCard}>
              <InfoRow label="Requested" value={profile?.deletionRequestedAt ?? '—'} />
            </Card>
          ) : null}
          <Button
            title={deletionRequested ? 'Deletion requested' : 'Request account deletion'}
            variant="outline"
            onPress={requestDeletion}
            loading={deleteRequest.isPending}
            disabled={deletionRequested}
            icon={<Trash2 size={18} color={colors.textPrimary} strokeWidth={1.8} />}
          />
          {deleteRequest.isError ? (
            <Text variant="caption" color="danger">
              Couldn&apos;t record the request. Check your connection and try again.
            </Text>
          ) : null}
        </View>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          CodeBro Academy · Built for beginners
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 24,
  },
  section: {
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  aboutCard: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoValue: {
    textAlign: 'right',
  },
  footer: {
    marginTop: 4,
  },
});
