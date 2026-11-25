import { useRouter } from 'expo-router';
import { Check, LogOut, Moon, Smartphone, Sun, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AdminHeader, AdminPanel } from '@/components/admin';
import {
  Button,
  Divider,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Screen,
  SegmentedControl,
  Text,
  type SegmentedOption,
} from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { useAuthStore, useProfile } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { useTheme } from '@/theme';
import type { ThemePreference } from '@/types';

const THEME_OPTIONS: SegmentedOption<ThemePreference>[] = [
  { value: 'system', label: 'System', icon: Smartphone },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

export default function AdminSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const signOut = useAuthStore((state) => state.signOut);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const themePreference = useSettingsStore((state) => state.themePreference);
  const setThemePreference = useSettingsStore((state) => state.setThemePreference);
  const [draft, setDraft] = useState<{ name: string; source: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const currentName = profile?.displayName ?? '';
  // Derived instead of copied in an effect: if the profile changes elsewhere,
  // the draft is ignored until the user edits again.
  const displayName = draft?.source === currentName ? draft.name : currentName;
  const updateDisplayName = (name: string) => setDraft({ name, source: currentName });

  if (!profile) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.content}>
        <AdminHeader title="Settings" breadcrumb={['Console', 'Settings']} />
        <LoadingState message="Loading console settings…" />
      </Screen>
    );
  }

  const trimmed = displayName.trim();
  const unchanged = trimmed === (profile.displayName ?? '');

  const save = () => {
    if (!trimmed || unchanged) return;
    setSaving(true);
    setSaveError(null);
    void updateProfile({ displayName: trimmed })
      .catch((error: unknown) => {
        setSaveError(error instanceof Error ? error.message : 'Could not save the display name.');
      })
      .finally(() => setSaving(false));
  };

  const handleSignOut = () => {
    confirmAction({
      title: 'Sign out?',
      message: 'You can sign back in with the same admin account.',
      confirmLabel: 'Sign out',
      destructive: true,
      onConfirm: () => {
        void signOut()
          .then(() => router.replace('/(auth)/welcome'))
          .catch(() => setSaveError('Could not sign out. Try again.'));
      },
    });
  };

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title="Settings"
        breadcrumb={['Console', 'Settings']}
        subtitle="Console appearance and account"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        <AdminPanel title="Appearance" subtitle="Applies to the whole app">
          <View style={styles.sectionBody}>
            <SegmentedControl
              options={THEME_OPTIONS}
              value={themePreference}
              onChange={setThemePreference}
              accessibilityLabel="Console appearance"
            />
          </View>
        </AdminPanel>

        <AdminPanel title="Account" subtitle="How your name appears in the console">
          {trimmed.length === 0 ? (
            <EmptyState
              icon={UserRound}
              title="No display name"
              description="Add a name so audit entries can identify your actions."
            />
          ) : (
            <View style={styles.sectionBody}>
              <Input
                value={displayName}
                onChangeText={updateDisplayName}
                placeholder="Display name"
                accessibilityLabel="Display name"
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
              />
              <Text variant="caption" color="textSecondary">
                Shown beside your actions in Activity.
              </Text>
              <Button
                title={unchanged ? 'Saved' : 'Save name'}
                variant="outline"
                icon={<Check size={18} color={colors.textPrimary} strokeWidth={2} />}
                disabled={unchanged || saving}
                loading={saving}
                onPress={save}
              />
              {saveError ? (
                <ErrorState
                  title="Couldn't save"
                  description={saveError}
                  onRetry={save}
                />
              ) : null}
            </View>
          )}
        </AdminPanel>

        <Divider />

        <AdminPanel title="Session" subtitle="End your admin session">
          <View style={styles.sectionBody}>
            <Button
              title="Sign out"
              variant="danger"
              icon={<LogOut size={18} color={colors.onPrimary} strokeWidth={2} />}
              onPress={handleSignOut}
            />
          </View>
        </AdminPanel>

        <Text variant="caption" color="textTertiary" align="center" style={styles.footer}>
          Console settings are limited to appearance, account name and session.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  scrollContent: { paddingTop: 14, paddingBottom: 32, gap: 12 },
  sectionBody: { gap: 10, paddingVertical: 14, paddingHorizontal: 14 },
  footer: { marginTop: 2 },
});
